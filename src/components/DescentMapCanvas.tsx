import { ScrollText } from 'lucide-react';
import { MODULE_BLUEPRINTS } from '../game/catalog';
import { getNextSchematicTier } from '../game/schematics';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
  getContractSealTooltip,
  getContractVariantLabel,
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
import { AbyssalShardIcon } from './AbyssalShardIcon';
import { DescentMobileStageGrid } from './campaign/DescentLaunchBar';
import {
  buildCurvedSegment,
  buildEndlessDarkLayoutForStratum,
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
      <div className="pointer-events-none absolute top-full left-1/2 -translate-x-1/2 mt-2 z-40 px-2.5 py-1 rounded-md bg-[#0B0F1A]/95 border border-[#2C364D] text-[10px] font-mono-tabular font-semibold text-[#8B98AE] flex items-center gap-1 shadow-lg shadow-black/80 whitespace-nowrap">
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
      className={`absolute top-full left-1/2 -translate-x-1/2 mt-2 z-40 min-h-[34px] px-4 py-1.5 rounded-lg text-xs font-display font-bold flex items-center gap-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.85)] cursor-pointer whitespace-nowrap transition-transform hover:scale-105 ${
        bounty ? bountyBtnClass : ctaButtonClass
      }`}
    >
      {bounty ? (
        <BountySealIcon variant={bounty.variant} title={getContractSealTooltip(bounty)} className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Play className="w-3 h-3 fill-current shrink-0" />
      )}
      <span>{bounty ? 'Start Bounty' : 'Start'}</span>
    </button>
  );
}

/**
 * Subtle engraved 1930s aviation cartography frame, coordinate gridlines,
 * elevation scale, and compass rose watermark so full-screen acts feel composed.
 */
function CartographicChartOverlay({
  accentHex,
  elevationLabel,
  sectorCode,
  isCosmic = false,
}: {
  accentHex: string;
  elevationLabel: string;
  sectorCode: string;
  isCosmic?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5] overflow-hidden"
    >
      {/* Subtle Latitude / Longitude Aviation Gridlines */}
      <svg
        viewBox="0 0 1200 680"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        {/* Horizontal latitude hairlines */}
        {[170, 340, 510].map((y) => (
          <line
            key={`lat-${y}`}
            x1="28"
            y1={y}
            x2="1172"
            y2={y}
            stroke={accentHex}
            strokeOpacity={isCosmic ? 0.07 : 0.09}
            strokeWidth="1"
            strokeDasharray="3 10"
          />
        ))}
        {/* Vertical longitude hairlines */}
        {[200, 400, 600, 800, 1000].map((x) => (
          <line
            key={`lon-${x}`}
            x1={x}
            y1="24"
            x2={x}
            y2="656"
            stroke={accentHex}
            strokeOpacity={isCosmic ? 0.06 : 0.08}
            strokeWidth="1"
            strokeDasharray="3 10"
          />
        ))}
        {/* Subtle altitude / bearing ticks along left margin */}
        {Array.from({ length: 11 }).map((_, idx) => {
          const y = 70 + idx * 54;
          const major = idx % 2 === 0;
          return (
            <line
              key={`tick-l-${idx}`}
              x1="18"
              y1={y}
              x2={major ? 30 : 24}
              y2={y}
              stroke={accentHex}
              strokeOpacity={major ? 0.24 : 0.14}
              strokeWidth="1"
            />
          );
        })}
        {/* Subtle compass degree ticks along bottom margin */}
        {Array.from({ length: 19 }).map((_, idx) => {
          const x = 90 + idx * 56;
          const major = idx % 3 === 0;
          return (
            <line
              key={`tick-b-${idx}`}
              x1={x}
              y1="664"
              x2={x}
              y2={major ? 652 : 658}
              stroke={accentHex}
              strokeOpacity={major ? 0.24 : 0.14}
              strokeWidth="1"
            />
          );
        })}
      </svg>

      {/* Hairline Inset Cartographic Frame with Corner Registration Brackets */}
      <div
        className="absolute inset-3.5 rounded-lg border"
        style={{ borderColor: `${accentHex}24` }}
      >
        <span
          className="absolute -top-px -left-px w-4 h-4 border-t-2 border-l-2 rounded-tl-md"
          style={{ borderColor: `${accentHex}66` }}
        />
        <span
          className="absolute -top-px -right-px w-4 h-4 border-t-2 border-r-2 rounded-tr-md"
          style={{ borderColor: `${accentHex}66` }}
        />
        <span
          className="absolute -bottom-px -left-px w-4 h-4 border-b-2 border-l-2 rounded-bl-md"
          style={{ borderColor: `${accentHex}66` }}
        />
        <span
          className="absolute -bottom-px -right-px w-4 h-4 border-b-2 border-r-2 rounded-br-md"
          style={{ borderColor: `${accentHex}66` }}
        />
      </div>

      {/* Bottom-Left Engraved Compass Rose & Elevation Legend */}
      <div className="absolute bottom-5 left-6 flex items-end gap-3 opacity-60">
        <svg
          width="54"
          height="54"
          viewBox="0 0 64 64"
          className="shrink-0"
        >
          <circle
            cx="32"
            cy="32"
            r="26"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.38"
            strokeWidth="1"
          />
          <circle
            cx="32"
            cy="32"
            r="21"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.22"
            strokeWidth="0.8"
            strokeDasharray="2 4"
          />
          {/* Cardinal needle */}
          <polygon
            points="32,8 35.5,28 32,32 28.5,28"
            fill={accentHex}
            fillOpacity="0.72"
          />
          <polygon
            points="32,56 35.5,36 32,32 28.5,36"
            fill={accentHex}
            fillOpacity="0.28"
          />
          <polygon
            points="56,32 36,35.5 32,32 36,28.5"
            fill={accentHex}
            fillOpacity="0.45"
          />
          <polygon
            points="8,32 28,35.5 32,32 28,28.5"
            fill={accentHex}
            fillOpacity="0.45"
          />
          <circle cx="32" cy="32" r="2.6" fill={accentHex} fillOpacity="0.85" />
          <text
            x="32"
            y="6"
            textAnchor="middle"
            fontSize="6.5"
            fontFamily="monospace"
            fontWeight="700"
            fill={accentHex}
            fillOpacity="0.75"
          >
            N
          </text>
        </svg>
        <div className="pb-1 font-mono-tabular text-[10.5px] leading-tight text-[#CBD5E1]/75">
          <div style={{ color: accentHex }} className="font-semibold tracking-wider uppercase">
            {sectorCode}
          </div>
          <div>Alt {elevationLabel}</div>
        </div>
      </div>

      {/* Bottom-Right Subtle Scale Bar */}
      <div className="absolute bottom-6 right-7 flex flex-col items-end gap-1 opacity-45">
        <div className="font-mono-tabular text-[9.5px] tracking-wider uppercase text-[#CBD5E1]">
          Airway Bearing · 1:50,000
        </div>
        <div className="flex items-center">
          <span
            className="h-1.5 w-8 border border-r-0"
            style={{ borderColor: accentHex, backgroundColor: `${accentHex}55` }}
          />
          <span
            className="h-1.5 w-8 border border-r-0"
            style={{ borderColor: accentHex }}
          />
          <span
            className="h-1.5 w-8 border"
            style={{ borderColor: accentHex, backgroundColor: `${accentHex}55` }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Evaluates a quadratic Bezier midpoint & tangent angle (degrees) for flight bearing chevrons.
 */
function getQuadraticMidpoint(
  a: Point,
  b: Point,
  curveOffsetY: number,
  svgHeight = 600
): { mx: number; my: number; angleDeg: number } {
  const x1 = toSvgX(a.x);
  const y1 = toSvgY(a.y, svgHeight);
  const x2 = toSvgX(b.x);
  const y2 = toSvgY(b.y, svgHeight);
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2 + curveOffsetY;
  // At t = 0.5: P(0.5) = 0.25*P0 + 0.5*C + 0.25*P1, tangent = P1 - P0
  const mx = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
  const my = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
  const angleDeg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return { mx, my, angleDeg };
}

function getSectionKeyForStage(stage: StageConfig): string {
  if (stage.isEndlessDark) {
    return `dark-${stage.darkStratum ?? 1}`;
  }
  return `act-${stage.actNumber}`;
}

export function DescentMapCanvas({
  highestUnlockedAct,
  clearedStageIds,
  selectedAct,
  selectedStage,
  activeBounties,
  devHoverInfo = false,
  focusStageRequest = null,
  finalMawUnlocked = false,
  mawProgress,
  onOpenFinalMaw,
  onSelectAct,
  onSelectStage,
  onLaunchStage,
}: DescentMapCanvasProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [hoveredStageId, setHoveredStageId] = useState<string | null>(null);
  const [visibleSectionKey, setVisibleSectionKey] = useState<string>(() =>
    getSectionKeyForStage(selectedStage)
  );
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const didInitialScrollRef = useRef(false);
  const lastScrolledSectionRef = useRef<string>('');

  const bountyByStageId = useMemo(() => {
    const map = new Map<string, BountyContract>();
    for (const b of activeBounties) {
      map.set(b.stageId, b);
    }
    return map;
  }, [activeBounties]);

  const stratumActs = useMemo(
    () =>
      STRATA_LAYOUTS.map((layout) => ({
        layout,
        act: getActConfig(layout.tierIndex + 1) as ActConfig,
      })),
    []
  );

  // Render all unlocked acts + at most 1 locked upcoming act below for clean vertical descent
  const visibleActEntries = useMemo(() => {
    const maxAct = Math.min(4, Math.max(1, highestUnlockedAct) + (highestUnlockedAct < 4 ? 1 : 0));
    return stratumActs.filter(({ act }) => act.actNumber <= maxAct);
  }, [stratumActs, highestUnlockedAct]);

  const darkUnlocked = isEndlessDarkUnlocked(clearedStageIds);
  const highestUnlockedDark = getHighestUnlockedDarkStage(clearedStageIds);
  const visibleDarkStageCount = darkUnlocked
    ? getVisibleDarkStageCount(highestUnlockedDark)
    : 0;
  const isEndlessSelected = Boolean(selectedStage.isEndlessDark);
  const nextSchematicTier = useMemo(() => getNextSchematicTier(clearedStageIds), [clearedStageIds]);

  const frontierStage = useMemo(
    () => getLatestAccessibleStage(highestUnlockedAct, clearedStageIds),
    [highestUnlockedAct, clearedStageIds]
  );
  const frontierCleared = clearedStageIds.includes(frontierStage.id);
  const frontierSectionKey = getSectionKeyForStage(frontierStage);

  const visibleDarkStrata = useMemo(() => {
    if (!darkUnlocked || visibleDarkStageCount <= 0) return [];
    const results: Array<{
      meta: (typeof ENDLESS_DARK_STRATA)[number];
      visual: ReturnType<typeof getDarkStratumVisual>;
      stages: StageConfig[];
      clearedCount: number;
    }> = [];

    for (const meta of ENDLESS_DARK_STRATA) {
      if (meta.depthStart > visibleDarkStageCount) break;
      const endStage = Math.min(meta.depthEnd, visibleDarkStageCount);
      const stages: StageConfig[] = [];
      let clearedCount = 0;
      for (let d = meta.depthStart; d <= endStage; d++) {
        const cfg = getEndlessDarkStageConfig(d);
        stages.push(cfg);
        if (clearedStageIds.includes(cfg.id)) clearedCount++;
      }
      results.push({
        meta,
        visual: getDarkStratumVisual(meta.stratum),
        stages,
        clearedCount,
      });
    }
    return results;
  }, [darkUnlocked, visibleDarkStageCount, clearedStageIds]);

  // Flat ordered list of vertical sections for seamless ↑ / ↓ map navigation
  const orderedSections = useMemo(() => {
    const list: Array<{
      key: string;
      label: string;
      shortLabel: string;
      locked?: boolean;
    }> = [];
    for (const { layout, act } of visibleActEntries) {
      list.push({
        key: `act-${act.actNumber}`,
        label: `Act ${layout.roman} · ${layout.shortBiome}`,
        shortLabel: `Act ${layout.roman}`,
        locked: act.actNumber > highestUnlockedAct,
      });
    }
    for (const entry of visibleDarkStrata) {
      list.push({
        key: `dark-${entry.meta.stratum}`,
        label: `Endless Dark · Stratum ${entry.meta.roman}`,
        shortLabel: `Dark ${entry.meta.roman}`,
      });
    }
    return list;
  }, [visibleActEntries, highestUnlockedAct, visibleDarkStrata]);

  const activeLayout: StratumLayout = isEndlessSelected
    ? buildEndlessDarkLayoutForStratum(selectedStage.darkStratum ?? 1)
    : STRATA_LAYOUTS[Math.max(0, Math.min(3, selectedAct - 1))];

  const mobileStages: StageConfig[] = useMemo(() => {
    if (isEndlessSelected && darkUnlocked) {
      const activeDarkStratum = selectedStage.darkStratum ?? 1;
      const entry =
        visibleDarkStrata.find((e) => e.meta.stratum === activeDarkStratum) ??
        visibleDarkStrata[0];
      return entry ? entry.stages : [];
    }
    return getActConfig(selectedAct).stages;
  }, [isEndlessSelected, darkUnlocked, selectedStage.darkStratum, visibleDarkStrata, selectedAct]);

  const mobileDarkTabs = useMemo(
    () =>
      visibleDarkStrata.map((entry) => ({
        stratum: entry.meta.stratum,
        roman: entry.meta.roman,
        chipLabel: `D-${entry.meta.depthStart}–${entry.stages[entry.stages.length - 1]?.endlessDepth ?? entry.meta.depthEnd}`,
        firstStageId: entry.stages[0]?.id ?? `dark-${entry.meta.depthStart}`,
        medallionActiveClass: entry.visual.medallionActiveClass,
        isActive:
          isEndlessSelected &&
          (selectedStage.darkStratum ?? 1) === entry.meta.stratum,
      })),
    [visibleDarkStrata, isEndlessSelected, selectedStage.darkStratum]
  );

  const scrollToSection = useCallback(
    (sectionKey: string, behavior: ScrollBehavior = 'smooth') => {
      const viewport = scrollViewportRef.current;
      const sectionEl = sectionRefs.current[sectionKey];
      if (!viewport || !sectionEl) return;
      viewport.scrollTo({
        top: sectionEl.offsetTop,
        behavior,
      });
    },
    []
  );

  // On mount and whenever selectedStage moves into a different section, scroll so the current section fills the screen
  const selectedSectionKey = getSectionKeyForStage(selectedStage);
  useEffect(() => {
    const isFirst = !didInitialScrollRef.current;
    if (!isFirst && lastScrolledSectionRef.current === selectedSectionKey) {
      return;
    }
    didInitialScrollRef.current = true;
    lastScrolledSectionRef.current = selectedSectionKey;
    const raf = window.requestAnimationFrame(() => {
      scrollToSection(selectedSectionKey, isFirst ? 'auto' : 'smooth');
      setVisibleSectionKey(selectedSectionKey);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [selectedSectionKey, scrollToSection]);

  // Explicit focus request (e.g. clicking an active bounty chip)
  useEffect(() => {
    if (!focusStageRequest) return;
    const targetStage = getStageById(focusStageRequest.stageId);
    const key = getSectionKeyForStage(targetStage);
    lastScrolledSectionRef.current = key;
    const raf = window.requestAnimationFrame(() => {
      scrollToSection(key, 'smooth');
      setVisibleSectionKey(key);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [focusStageRequest, scrollToSection]);

  // Track which section is currently filling the viewport as the player scrolls up/down
  useEffect(() => {
    const viewport = scrollViewportRef.current;
    if (!viewport) return;
    const handleScroll = () => {
      const midY = viewport.scrollTop + viewport.clientHeight * 0.45;
      let bestKey = orderedSections[0]?.key ?? 'act-1';
      for (const sec of orderedSections) {
        const el = sectionRefs.current[sec.key];
        if (!el) continue;
        if (el.offsetTop <= midY) {
          bestKey = sec.key;
        }
      }
      setVisibleSectionKey((prev) => (prev === bestKey ? prev : bestKey));
    };
    viewport.addEventListener('scroll', handleScroll, { passive: true });
    return () => viewport.removeEventListener('scroll', handleScroll);
  }, [orderedSections]);

  const handleJumpToFrontier = () => {
    if (!frontierStage.isEndlessDark && frontierStage.actNumber !== selectedAct) {
      onSelectAct(frontierStage.actNumber);
    }
    onSelectStage(frontierStage.id);
    scrollToSection(frontierSectionKey, 'smooth');
  };

  const frontierSectionIdx = orderedSections.findIndex(
    (s) => s.key === frontierSectionKey
  );
  const visibleSectionIdx = orderedSections.findIndex(
    (s) => s.key === visibleSectionKey
  );
  const prevVisibleSection =
    visibleSectionIdx > 0 ? orderedSections[visibleSectionIdx - 1] : null;
  const nextVisibleSection =
    visibleSectionIdx >= 0 && visibleSectionIdx < orderedSections.length - 1
      ? orderedSections[visibleSectionIdx + 1]
      : null;
  const showFrontierJumpButton =
    !frontierCleared &&
    frontierSectionIdx >= 0 &&
    visibleSectionIdx >= 0 &&
    visibleSectionKey !== frontierSectionKey;

  const markImageFailed = (key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-[#070B14]">
      {/* FLOATING TOP-RIGHT MAP NAVIGATOR (Prev / Next Map + Jump to Latest) */}
      {(prevVisibleSection || nextVisibleSection || showFrontierJumpButton) && (
        <nav
          aria-label="Chart Sector Navigation"
          className="hidden sm:flex items-center gap-1.5 absolute top-5 right-6 z-30"
        >
          {prevVisibleSection && (
            <button
              type="button"
              onClick={() => scrollToSection(prevVisibleSection.key, 'smooth')}
              title={`Scroll up to ${prevVisibleSection.label}`}
              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0B101D]/88 hover:bg-[#141D32]/95 border border-white/15 hover:border-white/30 text-[#CBD5E1] hover:text-white text-xs font-display font-semibold shadow-lg shadow-black/55 backdrop-blur-xs cursor-pointer whitespace-nowrap transition-colors"
            >
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              <span>{prevVisibleSection.shortLabel}</span>
            </button>
          )}

          {nextVisibleSection && (
            <button
              type="button"
              onClick={() => scrollToSection(nextVisibleSection.key, 'smooth')}
              title={`Jump down to ${nextVisibleSection.label}`}
              className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1 rounded-lg bg-[#0D1424]/92 hover:bg-[#17223B]/95 border border-[#E5B85C]/45 hover:border-[#F5C563]/80 text-[#F4EFE6] text-xs font-display font-semibold shadow-lg shadow-black/60 backdrop-blur-xs cursor-pointer whitespace-nowrap transition-colors"
            >
              <span>
                Next: {nextVisibleSection.shortLabel}
                {nextVisibleSection.locked ? ' (Locked)' : ''}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />
            </button>
          )}

          {showFrontierJumpButton && (
            <button
              type="button"
              onClick={handleJumpToFrontier}
              title={`Jump straight to latest unlocked stage ${frontierStage.code}`}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg bg-[#1D160A]/92 hover:bg-[#2B200E] border border-[#E5B85C]/75 text-[#FDE68A] text-xs font-display font-bold shadow-lg shadow-black/65 backdrop-blur-xs cursor-pointer whitespace-nowrap transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />
              <span>Latest: {frontierStage.code}</span>
              {frontierSectionIdx > visibleSectionIdx ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />
              )}
            </button>
          )}
        </nav>
      )}

      {/* NEXT ENDLESS DARK SCHEMATIC TIER (Drafting Table goal callout) */}
      {isEndlessSelected && darkUnlocked && nextSchematicTier && (
        <div
          className="absolute left-1/2 -translate-x-1/2 top-3 sm:top-5 z-30 max-w-[min(70vw,420px)] inline-flex items-start gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1622]/92 border border-sky-400/45 text-[11.5px] leading-snug text-sky-100 shadow-lg shadow-black/55 backdrop-blur-xs"
          title="Clearing this depth opens new schematics at the Hangar Drafting Table."
        >
          <ScrollText className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            Next schematics: <strong>D-{nextSchematicTier.depth}</strong> ·{' '}
            {nextSchematicTier.schematics
              .map((sd) => MODULE_BLUEPRINTS[sd.archetypeId]?.name ?? sd.archetypeId)
              .join(', ')}
          </span>
        </div>
      )}

      {/* DESKTOP / TABLET FULL-SCREEN VERTICAL SCROLLABLE MAP SECTIONS */}
      <div
        ref={scrollViewportRef}
        className="hidden sm:block flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden scroll-smooth relative"
      >
        {/* ACTS 1–4: FULL-SCREEN ILLUSTRATED AVIATION CARTOGRAPHY SECTIONS */}
        {visibleActEntries.map(({ layout, act }, idx) => {
          const sectionKey = `act-${act.actNumber}`;
          const actUnlocked = act.actNumber <= highestUnlockedAct;
          const clearedCount = act.stages.filter((s) =>
            clearedStageIds.includes(s.id)
          ).length;
          const prevSection = idx > 0 ? orderedSections[idx - 1] : null;
          const nextSection = orderedSections[idx + 1] ?? null;
          const stageCoords = layout.fullScreenStages;

          return (
            <section
              key={sectionKey}
              ref={(el) => {
                sectionRefs.current[sectionKey] = el;
              }}
              aria-label={`Act ${layout.roman}: ${layout.shortBiome}`}
              className="relative w-full h-full min-h-[500px] overflow-hidden select-none"
              style={{ backgroundColor: layout.sectionTintHex }}
            >
              {/* Full-Bleed Painted Biome Artwork */}
              {!failedImages[sectionKey] ? (
                <img
                  src={layout.fullScreenImageUrl}
                  alt={`${layout.shortBiome} flight sector`}
                  referrerPolicy="no-referrer"
                  onError={() => markImageFailed(sectionKey)}
                  className={`pointer-events-none absolute inset-0 w-full h-full object-cover object-center transition-opacity ${
                    actUnlocked ? 'opacity-95' : 'opacity-35 grayscale-[40%]'
                  }`}
                />
              ) : (
                <div
                  className="pointer-events-none absolute inset-0 w-full h-full"
                  style={{
                    background: `radial-gradient(ellipse at 50% 45%, ${layout.strokeSoftHex}, ${layout.sectionTintHex} 72%)`,
                  }}
                />
              )}

              {/* Focused Vignette — keeps painted sky vibrant in center while grounding edges */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 48%, rgba(7,11,20,0.06) 28%, rgba(7,11,20,0.68) 100%)',
                }}
              />
              {prevSection && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#070B14]/80 to-transparent"
                />
              )}
              {nextSection && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#070B14]/80 to-transparent"
                />
              )}

              {/* Engraved 1930s Cartographic Grid, Frame, & Compass Rose */}
              <CartographicChartOverlay
                accentHex={layout.strokeHex}
                elevationLabel={layout.elevationLabel}
                sectorCode={`Sector ${layout.roman}`}
              />

              {/* Section Landmark Title Plaque (Top-Left inside chart frame) */}
              <div className="pointer-events-none absolute top-6 left-7 z-20 flex items-center gap-3.5">
                <span
                  className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-display text-base font-bold shadow-lg shadow-black/65 ${
                    actUnlocked
                      ? layout.medallionActiveClass
                      : 'bg-[#121622]/90 border-[#334155] text-[#64748B]'
                  }`}
                >
                  {actUnlocked ? layout.roman : <Lock className="w-4 h-4" />}
                </span>
                <div className="drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
                  <div className="font-display text-xl sm:text-2xl font-bold text-[#FAF4E8] leading-tight tracking-tight">
                    {layout.shortBiome}
                  </div>
                  <div className="font-mono-tabular text-[11px] font-semibold text-[#CBD5E1]/90 mt-0.5">
                    {actUnlocked
                      ? `Act ${layout.roman} · ${clearedCount} / 4 Cleared`
                      : `Act ${layout.roman} · Locked`}
                  </div>
                </div>
              </div>

              {/* Locked Act Fog Plaque */}
              {!actUnlocked ? (
                <div className="absolute inset-0 z-10 flex items-center justify-center px-6">
                  <div className="px-6 py-4 rounded-xl bg-[#0B101C]/88 border border-[#334155]/75 text-center shadow-2xl shadow-black/75 max-w-sm">
                    <Lock className="w-6 h-6 text-[#94A3B8] mx-auto mb-2" />
                    <div className="font-display text-base font-bold text-[#E2E8F0]">
                      Act {layout.roman} · {layout.shortBiome}
                    </div>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      Defeat the Act {act.actNumber - 1} Boss to chart this sector.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Sweeping Flight Plan SVG with Bearing Chevrons & Waypoint Anchors */}
                  <svg
                    viewBox="0 0 1000 600"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 w-full h-full z-10"
                  >
                    {stageCoords.slice(0, -1).map((fromPt, segIdx) => {
                      const toPt = stageCoords[segIdx + 1];
                      const prevStage = act.stages[segIdx];
                      const nextStage = act.stages[segIdx + 1];
                      const segCleared = clearedStageIds.includes(prevStage.id);
                      const segUnlocked = isStageUnlocked(
                        nextStage,
                        highestUnlockedAct,
                        clearedStageIds
                      );
                      const curveOffset = segIdx % 2 === 0 ? -42 : 42;
                      const d = buildCurvedSegment(fromPt, toPt, curveOffset, 600);
                      const mid = getQuadraticMidpoint(fromPt, toPt, curveOffset, 600);

                      return (
                        <g key={`route-${prevStage.id}-${nextStage.id}`}>
                          {/* Dark ink contrast shadow */}
                          <path
                            d={d}
                            fill="none"
                            stroke="rgba(5, 8, 16, 0.78)"
                            strokeWidth={segUnlocked ? 7.5 : 5}
                            strokeLinecap="round"
                          />
                          {/* Soft atmospheric route glow */}
                          {segUnlocked && (
                            <path
                              d={d}
                              fill="none"
                              stroke={layout.strokeSoftHex}
                              strokeWidth={13}
                              strokeLinecap="round"
                            />
                          )}
                          {/* Main airway line */}
                          <path
                            d={d}
                            fill="none"
                            stroke={
                              segCleared
                                ? layout.strokeHex
                                : segUnlocked
                                  ? '#F5C563'
                                  : 'rgba(148, 163, 184, 0.32)'
                            }
                            strokeWidth={segUnlocked ? 2.8 : 2}
                            strokeDasharray={segCleared ? undefined : '10 8'}
                            strokeLinecap="round"
                          />
                          {/* Mid-leg directional flight bearing chevron */}
                          {segUnlocked && (
                            <g transform={`translate(${mid.mx}, ${mid.my}) rotate(${mid.angleDeg})`}>
                              <path
                                d="M -5 -4.5 L 4 0 L -5 4.5"
                                fill="none"
                                stroke={segCleared ? layout.strokeHex : '#FDE68A'}
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </g>
                          )}
                        </g>
                      );
                    })}

                    {/* Concentric cartographic survey rings directly under each waypoint */}
                    {stageCoords.map((pt, i) => {
                      const stg = act.stages[i];
                      const isBoss = Boolean(stg?.isBossStage);
                      const cx = toSvgX(pt.x);
                      const cy = toSvgY(pt.y, 600);
                      return (
                        <g key={`anchor-${stg.id}`}>
                          <circle
                            cx={cx}
                            cy={cy}
                            r={isBoss ? 34 : 24}
                            fill="none"
                            stroke={layout.strokeHex}
                            strokeOpacity={isBoss ? 0.28 : 0.18}
                            strokeWidth="1.2"
                            strokeDasharray={isBoss ? '4 4' : undefined}
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {/* 4 Aviation Waypoint Medallions + Uncramped Nameplates */}
                  {act.stages.map((stage, stageIdx) => {
                    const pos = stageCoords[stageIdx];
                    const unlocked = isStageUnlocked(
                      stage,
                      highestUnlockedAct,
                      clearedStageIds
                    );
                    const cleared = clearedStageIds.includes(stage.id);
                    const isSelected = stage.id === selectedStage.id;
                    const isFrontier = stage.id === frontierStage.id && !cleared;
                    const bounty = bountyByStageId.get(stage.id) ?? null;
                    const isHovered = hoveredStageId === stage.id;
                    const isRightEdge = stageIdx === act.stages.length - 1;
                    const isLeftEdge = stageIdx === 0;
                    const isBoss = Boolean(stage.isBossStage);

                    return (
                      <div
                        key={stage.id}
                        style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                          isHovered ? 'z-40' : isSelected ? 'z-30' : isFrontier ? 'z-25' : 'z-20'
                        }`}
                      >
                        {/* Subtle NEXT Tag Above Latest Unlocked Stage */}
                        {isFrontier && (
                          <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 flex items-center gap-1 px-2 py-0.5 rounded bg-[#221A0C]/95 border border-[#E5B85C]/75 text-[#FDE68A] font-display text-[10px] font-bold uppercase tracking-wider shadow-md whitespace-nowrap">
                            <Sparkles className="w-2.5 h-2.5 shrink-0 text-[#E5B85C]" />
                            <span>Next Stage</span>
                          </div>
                        )}

                        {/* Bounty Floating Tag */}
                        {bounty && !isFrontier && (
                          <div
                            className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 flex items-center gap-1 px-2 py-0.5 rounded bg-[#1D0C18]/95 border border-rose-400/75 text-[10px] font-mono-tabular font-bold uppercase shadow-lg whitespace-nowrap"
                            style={{
                              color: BOUNTY_VARIANT_LABELS[bounty.variant].accentHex,
                            }}
                          >
                            <BountySealIcon variant={bounty.variant} title={getContractSealTooltip(bounty)} className="w-3 h-3 shrink-0" />
                            <span>
                              {bounty.variant === 'standard'
                                ? 'Bounty'
                                : getContractVariantLabel(bounty).badge}
                            </span>
                          </div>
                        )}

                        <button
                          type="button"
                          data-stage-id={stage.id}
                          aria-pressed={isSelected}
                          aria-label={`${stage.code} ${stage.name}${isFrontier ? ' (Latest Unlocked)' : ''}${cleared ? ' (Cleared)' : unlocked ? '' : ' (Locked)'}`}
                          onMouseEnter={() => setHoveredStageId(stage.id)}
                          onMouseLeave={() =>
                            setHoveredStageId((prev) => (prev === stage.id ? null : prev))
                          }
                          onFocus={() => setHoveredStageId(stage.id)}
                          onBlur={() =>
                            setHoveredStageId((prev) => (prev === stage.id ? null : prev))
                          }
                          onClick={() => {
                            if (act.actNumber !== selectedAct) {
                              onSelectAct(act.actNumber);
                            }
                            onSelectStage(stage.id);
                          }}
                          onDoubleClick={() => {
                            if (unlocked) onLaunchStage(stage);
                          }}
                          className={`group relative flex flex-col items-center justify-center rounded-full border-2 transition-all duration-150 cursor-pointer focus-visible:outline-none ${
                            isBoss ? 'w-16 h-16' : 'w-12 h-12'
                          } ${
                            bounty
                              ? isSelected
                                ? 'bg-[#281120] border-rose-300 ring-2 ring-rose-400/65 shadow-[0_0_24px_rgba(244,63,94,0.45)] scale-105'
                                : 'bg-[#1D0E19] border-rose-500/85 hover:border-rose-300 shadow-[0_8px_22px_rgba(0,0,0,0.8)] hover:scale-105'
                              : isFrontier
                                ? isSelected
                                  ? 'bg-[#241B0B] border-[#F5C563] ring-2 ring-[#E5B85C]/65 shadow-[0_8px_22px_rgba(229,184,92,0.28)] scale-105'
                                  : 'bg-[#1B150A] border-[#E5B85C] hover:border-[#F5C563] shadow-[0_6px_18px_rgba(229,184,92,0.2)] hover:scale-105'
                                : isSelected
                                  ? `${layout.activeBgClass} ${layout.activeBorderClass} ring-2 ${layout.ringClass} shadow-[0_10px_26px_rgba(0,0,0,0.88)] scale-105`
                                  : cleared
                                    ? 'bg-[#0E1A1C] border-emerald-400/75 hover:border-emerald-300 shadow-[0_8px_22px_rgba(0,0,0,0.8)] hover:scale-105'
                                    : unlocked
                                      ? 'bg-[#111827] border-[#B6904D]/80 hover:border-[#F5C563] shadow-[0_8px_22px_rgba(0,0,0,0.8)] hover:scale-105'
                                      : 'bg-[#0C101B]/90 border-[#28334A] opacity-65 hover:opacity-85 shadow-lg'
                          }`}
                        >
                          {isBoss && (
                            <Crown
                              className={`w-4 h-4 mb-0.5 ${
                                unlocked ? 'text-[#F5C563]' : 'text-[#64748B]'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={`font-mono-tabular font-bold leading-none ${
                              isBoss ? 'text-[13px]' : 'text-xs'
                            } ${
                              isFrontier
                                ? 'text-[#FDE68A]'
                                : bounty
                                  ? 'text-rose-200'
                                  : cleared
                                    ? 'text-emerald-300'
                                    : unlocked
                                      ? layout.textAccentClass
                                      : 'text-[#64748B]'
                            }`}
                          >
                            {stage.code}
                          </span>

                          {/* Corner status pin (Cleared check or Locked icon) */}
                          {cleared ? (
                            <span
                              aria-label="Cleared"
                              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#091516] border border-emerald-400/80 flex items-center justify-center shadow-md"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            </span>
                          ) : !unlocked ? (
                            <span
                              aria-label="Locked"
                              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#0B0F1A] border border-[#334155] flex items-center justify-center shadow-md"
                            >
                              <Lock className="w-3 h-3 text-[#64748B]" />
                            </span>
                          ) : null}
                        </button>

                        {/* Clean Uncramped Nameplate + Selected Launch CTA Stacked Below Medallion */}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2.5 flex flex-col items-center gap-1.5 z-30">
                          <button
                            type="button"
                            onClick={() => {
                              if (act.actNumber !== selectedAct) {
                                onSelectAct(act.actNumber);
                              }
                              onSelectStage(stage.id);
                            }}
                            onDoubleClick={() => {
                              if (unlocked) onLaunchStage(stage);
                            }}
                            onMouseEnter={() => setHoveredStageId(stage.id)}
                            onMouseLeave={() =>
                              setHoveredStageId((prev) => (prev === stage.id ? null : prev))
                            }
                            className={`px-3 py-1.5 rounded-lg border text-center backdrop-blur-xs transition-colors whitespace-nowrap shadow-[0_8px_20px_rgba(0,0,0,0.75)] cursor-pointer ${
                              isSelected
                                ? 'bg-[#0E1422]/94 border-[#E5B85C]/75'
                                : isFrontier
                                  ? 'bg-[#171209]/92 border-[#E5B85C]/55'
                                  : 'bg-[#0A0F1B]/86 border-white/12 hover:border-white/25'
                            }`}
                          >
                            <div
                              className={`font-display text-sm font-bold leading-snug ${
                                unlocked ? 'text-[#FAF4E8]' : 'text-[#94A3B8]'
                              }`}
                            >
                              {stage.name}
                            </div>
                            <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[11px] text-[#CBD5E1]/90">
                              <ItemTypeIcon
                                type={stage.dropBias}
                                className="w-3 h-3 shrink-0"
                              />
                              <span className={ITEM_ICON_META[stage.dropBias].colorClass}>
                                {stage.dropBiasLabel}
                              </span>
                              {isBoss && (
                                <>
                                  <span aria-hidden="true" className="text-white/25">·</span>
                                  <span className="font-mono-tabular text-[10.5px] font-semibold text-[#F5C563]">
                                    Boss
                                  </span>
                                </>
                              )}
                            </div>
                          </button>

                          {isSelected &&
                            (unlocked ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onLaunchStage(stage);
                                }}
                                className={`min-h-[34px] px-4 py-1.5 rounded-lg text-xs font-display font-bold flex items-center gap-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.85)] cursor-pointer whitespace-nowrap transition-transform hover:scale-105 ${
                                  bounty
                                    ? bounty.variant === 'double_boss'
                                      ? 'bg-purple-400 hover:bg-purple-300 text-[#0A0816] ring-1 ring-purple-200/75'
                                      : 'bg-rose-500 hover:bg-rose-400 text-[#FFFBEB] ring-1 ring-rose-200/60'
                                    : layout.ctaButtonClass
                                }`}
                              >
                                {bounty ? (
                                  <BountySealIcon
                                    variant={bounty.variant} title={getContractSealTooltip(bounty)}
                                    className="w-3.5 h-3.5 shrink-0"
                                  />
                                ) : (
                                  <Play className="w-3 h-3 fill-current shrink-0" />
                                )}
                                <span>{bounty ? 'Start Bounty' : 'Start'}</span>
                              </button>
                            ) : (
                              <div className="pointer-events-none px-2.5 py-1 rounded-md bg-[#0B0F1A]/95 border border-[#2C364D] text-[10px] font-mono-tabular font-semibold text-[#8B98AE] flex items-center gap-1 shadow-lg shadow-black/80 whitespace-nowrap">
                                <Lock className="w-2.5 h-2.5 shrink-0" />
                                <span>Locked</span>
                              </div>
                            ))}
                        </div>

                        {/* Hover Details Tooltip (only needed for Bounty rules or Dev mode now that nameplate shows full name & drop bias) */}
                        {isHovered && (bounty || devHoverInfo) && (
                          <div
                            className={`pointer-events-none absolute z-50 w-56 rounded-lg bg-[#0A0E18]/96 border border-[#8A6A38]/60 px-3 py-2 shadow-2xl shadow-black/90 text-xs bottom-full mb-3 ${
                              isRightEdge
                                ? 'right-0'
                                : isLeftEdge
                                  ? 'left-0'
                                  : 'left-1/2 -translate-x-1/2'
                            }`}
                          >
                            {bounty && (
                              <div className="text-[11px]">
                                <div
                                  className="font-semibold"
                                  style={{
                                    color: BOUNTY_MUTATORS[bounty.mutatorId].accentHex,
                                  }}
                                >
                                  {BOUNTY_MUTATORS[bounty.mutatorId].name}
                                </div>
                                <div className="text-[#CBD5E1] mt-0.5">
                                  {BOUNTY_MUTATORS[bounty.mutatorId].shortRule}
                                </div>
                              </div>
                            )}
                            {devHoverInfo && (
                              <div
                                className={`${bounty ? 'mt-1.5 pt-1.5 border-t border-sky-400/30' : ''} font-mono-tabular text-[10px] text-sky-300 space-y-0.5`}
                              >
                                {formatDevStageHoverLines(stage).map((line) => (
                                  <div key={line}>{line}</div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </section>
          );
        })}

        {/* ENDLESS DARK STRATA: EACH UNLOCKED STRATUM FILLS THE FULL MAP VIEWPORT HEIGHT */}
        {visibleDarkStrata.map((entry, darkIdx) => {
          const sectionKey = `dark-${entry.meta.stratum}`;
          const secGlobalIdx = visibleActEntries.length + darkIdx;
          const prevSection = secGlobalIdx > 0 ? orderedSections[secGlobalIdx - 1] : null;
          const nextSection = orderedSections[secGlobalIdx + 1] ?? null;
          const hasSecondRow = entry.stages.length > 5;
          const row1Stages = entry.stages.slice(0, 5);
          const row2Stages = entry.stages.slice(5, 10);

          const stagePositions: Array<{ stage: StageConfig; pt: Point }> = [];
          const row1BaseY = hasSecondRow ? 35 : 50;
          const row2BaseY = 67;
          const colsX = [13, 31.5, 50, 68.5, 87];

          row1Stages.forEach((stage, colIdx) => {
            stagePositions.push({
              stage,
              pt: {
                x: colsX[colIdx] ?? 50,
                y: row1BaseY + (entry.visual.row1YOffset[colIdx] ?? 0),
              },
            });
          });
          row2Stages.forEach((stage, colIdx) => {
            // Serpentine right-to-left flow on row 2 for clean path readability
            const revCol = 4 - colIdx;
            stagePositions.push({
              stage,
              pt: {
                x: colsX[revCol] ?? 50,
                y: row2BaseY + (entry.visual.row2YOffset[revCol] ?? 0),
              },
            });
          });

          return (
            <section
              key={sectionKey}
              ref={(el) => {
                sectionRefs.current[sectionKey] = el;
              }}
              aria-label={`The Endless Dark Stratum ${entry.meta.roman}`}
              className="relative w-full h-full min-h-[520px] overflow-hidden select-none"
              style={{ backgroundColor: entry.visual.seamBgHex }}
            >
              <EldritchMawStratumBackdrop
                stratum={entry.meta.stratum}
                hasRow2={hasSecondRow}
              />

              {/* Subtle Top/Bottom Vertical Transitions */}
              {prevSection && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#070B14]/80 to-transparent"
                />
              )}
              {nextSection && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#070B14]/80 to-transparent"
                />
              )}

              {/* Subtle Cosmic Cartographic Frame */}
              <CartographicChartOverlay
                accentHex={entry.visual.strokeHex}
                elevationLabel={`Depth ${entry.meta.depthStart}–${entry.meta.depthEnd}`}
                sectorCode={`Stratum ${entry.meta.roman}`}
                isCosmic
              />

              {/* Stratum Landmark Title (Top-Left) */}
              <div className="pointer-events-none absolute top-6 left-7 z-20 flex items-center gap-3.5">
                <span
                  className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-display text-base font-bold shadow-lg shadow-black/70 ${entry.visual.medallionActiveClass}`}
                >
                  {entry.meta.roman}
                </span>
                <div className="drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                  <div className="font-display text-xl sm:text-2xl font-bold text-[#FAF4E8] leading-tight tracking-tight">
                    Endless Dark · Stratum {entry.meta.roman}
                  </div>
                  <div className="font-mono-tabular text-[11px] font-semibold text-[#CBD5E1]/90 mt-0.5">
                    {entry.clearedCount} / 10 Cleared
                  </div>
                </div>
              </div>

              {/* Serpentine Path SVG */}
              <svg
                viewBox="0 0 1000 600"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full z-10"
              >
                {stagePositions.slice(0, -1).map((fromItem, segIdx) => {
                  const toItem = stagePositions[segIdx + 1];
                  const segCleared = clearedStageIds.includes(fromItem.stage.id);
                  const d = buildCurvedSegment(
                    fromItem.pt,
                    toItem.pt,
                    segIdx === 4 ? 0 : segIdx % 2 === 0 ? -24 : 24,
                    600
                  );
                  return (
                    <g key={`dark-route-${fromItem.stage.id}-${toItem.stage.id}`}>
                      <path
                        d={d}
                        fill="none"
                        stroke="rgba(4, 6, 14, 0.76)"
                        strokeWidth={6}
                        strokeLinecap="round"
                      />
                      <path
                        d={d}
                        fill="none"
                        stroke={segCleared ? entry.visual.strokeHex : '#F5C563'}
                        strokeWidth={2.5}
                        strokeDasharray={segCleared ? undefined : '8 7'}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Endless Dark Depth Nodes */}
              {stagePositions.map(({ stage, pt }) => {
                const unlocked = isStageUnlocked(
                  stage,
                  highestUnlockedAct,
                  clearedStageIds
                );
                const cleared = clearedStageIds.includes(stage.id);
                const isSelected = stage.id === selectedStage.id;
                const isFrontier = stage.id === frontierStage.id && !cleared;
                const bounty = bountyByStageId.get(stage.id) ?? null;
                const isHovered = hoveredStageId === stage.id;
                const isRightEdge = pt.x >= 75;
                const isLeftEdge = pt.x <= 25;

                return (
                  <div
                    key={stage.id}
                    style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                      isHovered ? 'z-40' : isSelected ? 'z-30' : isFrontier ? 'z-25' : 'z-20'
                    }`}
                  >
                    {isFrontier && (
                      <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-30 flex items-center gap-1 px-2 py-0.5 rounded bg-[#221A0C]/95 border border-[#E5B85C]/75 text-[#FDE68A] font-display text-[10px] font-bold uppercase tracking-wider shadow-md whitespace-nowrap">
                        <Sparkles className="w-2.5 h-2.5 shrink-0 text-[#E5B85C]" />
                        <span>Next</span>
                      </div>
                    )}

                    {bounty && !isFrontier && (
                      <div
                        className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-30 flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1D0C18]/95 border border-rose-400/75 text-[9.5px] font-mono-tabular font-bold uppercase whitespace-nowrap"
                        style={{
                          color: BOUNTY_VARIANT_LABELS[bounty.variant].accentHex,
                        }}
                      >
                        <BountySealIcon variant={bounty.variant} title={getContractSealTooltip(bounty)} className="w-3 h-3 shrink-0" />
                        <span>Bounty</span>
                      </div>
                    )}

                    <button
                      type="button"
                      data-stage-id={stage.id}
                      aria-pressed={isSelected}
                      aria-label={`${stage.code} ${stage.name}${isFrontier ? ' (Latest Unlocked)' : ''}`}
                      onMouseEnter={() => setHoveredStageId(stage.id)}
                      onMouseLeave={() =>
                        setHoveredStageId((prev) => (prev === stage.id ? null : prev))
                      }
                      onFocus={() => setHoveredStageId(stage.id)}
                      onBlur={() =>
                        setHoveredStageId((prev) => (prev === stage.id ? null : prev))
                      }
                      onClick={() => onSelectStage(stage.id)}
                      onDoubleClick={() => {
                        if (unlocked) onLaunchStage(stage);
                      }}
                      className={`min-w-[116px] max-w-[152px] px-3 py-2 rounded-xl border-2 text-left transition-all cursor-pointer backdrop-blur-xs shadow-[0_6px_18px_rgba(0,0,0,0.72)] ${
                        bounty
                          ? isSelected
                            ? 'bg-[#26101E]/95 border-rose-300 ring-2 ring-rose-400/65'
                            : 'bg-[#1B0D18]/92 border-rose-500/80 hover:border-rose-300'
                          : isFrontier
                            ? isSelected
                              ? 'bg-[#20180B]/95 border-[#F5C563] ring-1 ring-[#E5B85C]/65 shadow-[0_6px_16px_rgba(229,184,92,0.2)] scale-[1.03]'
                              : 'bg-[#19140B]/94 border-[#E5B85C]/85 hover:border-[#F5C563] shadow-[0_4px_12px_rgba(229,184,92,0.14)] hover:scale-[1.02]'
                            : isSelected
                              ? `${entry.visual.activeBgClass} ${entry.visual.activeBorderClass} ring-2 ${entry.visual.ringClass} scale-[1.04]`
                              : cleared
                                ? 'bg-[#0E171D]/90 border-emerald-500/50 hover:border-emerald-300/80'
                                : 'bg-[#111526]/92 border-indigo-400/50 hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`font-mono-tabular text-xs font-bold ${
                            isFrontier
                              ? 'text-[#FDE68A]'
                              : cleared
                                ? 'text-emerald-300'
                                : entry.visual.textAccentClass
                          }`}
                        >
                          {stage.code}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {stage.isBossStage && (
                            <Crown className="w-3 h-3 text-[#F5C563]" aria-label="Boss Depth" />
                          )}
                          {cleared ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <ItemTypeIcon type={stage.dropBias} className="w-3.5 h-3.5" />
                          )}
                        </div>
                      </div>
                      <div className="mt-0.5 font-display text-xs font-bold text-[#FAF4E8] truncate">
                        {stage.isBossStage && stage.bossEvolutionTier
                          ? `Nyx ${ROMAN_FORMS[stage.bossEvolutionTier]}`
                          : stage.name}
                      </div>
                    </button>

                    {isSelected && (
                      <InlineStageStartButton
                        stage={stage}
                        unlocked={unlocked}
                        bounty={bounty}
                        ctaButtonClass={entry.visual.ctaButtonClass}
                        onLaunchStage={onLaunchStage}
                      />
                    )}

                    {isHovered && (
                      <div
                        className={`pointer-events-none absolute z-50 w-56 rounded-lg bg-[#0A0E18]/96 border border-indigo-400/50 px-3 py-2 shadow-2xl shadow-black/90 text-xs ${
                          pt.y > 55 || isSelected
                            ? 'bottom-full mb-3'
                            : 'top-full mt-2.5'
                        } ${
                          isRightEdge
                            ? 'right-0'
                            : isLeftEdge
                              ? 'left-0'
                              : 'left-1/2 -translate-x-1/2'
                        }`}
                      >
                        <div className="font-display font-bold text-[#FAF4E8] truncate">
                          {stage.code} · {stage.name}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#CBD5E1]">
                          <ItemTypeIcon type={stage.dropBias} className="w-3 h-3 shrink-0" />
                          <span className={ITEM_ICON_META[stage.dropBias].colorClass}>
                            {stage.dropBiasLabel}
                          </span>
                          {cleared && (
                            <span className="text-emerald-300 font-semibold">· Cleared</span>
                          )}
                        </div>
                        {bounty && (
                          <div className="mt-1.5 pt-1.5 border-t border-rose-500/35 text-[11px]">
                            <div
                              className="font-semibold"
                              style={{
                                color: BOUNTY_MUTATORS[bounty.mutatorId].accentHex,
                              }}
                            >
                              {BOUNTY_MUTATORS[bounty.mutatorId].name}
                            </div>
                            <div className="text-[#CBD5E1]">
                              {BOUNTY_MUTATORS[bounty.mutatorId].shortRule}
                            </div>
                          </div>
                        )}
                        {devHoverInfo && (
                          <div className="mt-1.5 pt-1.5 border-t border-sky-400/30 font-mono-tabular text-[10px] text-sky-300 space-y-0.5">
                            {formatDevStageHoverLines(stage).map((line) => (
                              <div key={line}>{line}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}

        {/* FINAL MAW ABYSSAL TRENCH GATEWAY (below Depth 50 once unlocked) */}
        {darkUnlocked && (finalMawUnlocked || highestUnlockedDark >= ENDLESS_DARK_MAX_STAGE) && (
          <section className="relative w-full py-10 px-6 bg-gradient-to-b from-[#04070E] to-[#061119] border-t border-teal-400/30 flex items-center justify-center">
            <div className="max-w-lg w-full rounded-xl bg-[#08151E]/95 border border-teal-400/55 px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-2xl shadow-black/80">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[#0D242E] border border-teal-400/60 flex items-center justify-center shrink-0">
                  <AbyssalShardIcon className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-[#F4EFE6]">
                    The Final Maw
                  </div>
                  <div className="text-xs text-teal-200/80 font-mono-tabular">
                    {finalMawUnlocked
                      ? `Best Depth: ${
                          (mawProgress?.bestClearedDepth ?? 0) > 0
                            ? `M-${mawProgress?.bestClearedDepth}`
                            : 'Uncharted'
                        } · ${(mawProgress?.abyssalShards ?? 0).toLocaleString()} Shards`
                      : 'Defeat D-50 Nyx Ascendant to unseal'}
                  </div>
                </div>
              </div>
              {finalMawUnlocked && onOpenFinalMaw && (
                <button
                  type="button"
                  onClick={onOpenFinalMaw}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-teal-400 hover:bg-teal-300 text-[#051017] font-display font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  Enter Final Maw
                </button>
              )}
            </div>
          </section>
        )}
      </div>

      {/* MOBILE STAGE GRID (< 640px) */}
      <DescentMobileStageGrid
        stratumActs={stratumActs}
        selectedAct={selectedAct}
        isEndlessSelected={isEndlessSelected}
        darkStrataTabs={mobileDarkTabs}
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
    </div>
  );
}
