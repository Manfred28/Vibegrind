import {
  CheckCircle2,
  Crown,
  KeyRound,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  getEternalLightStageConfig,
  StageConfig,
} from '../../game/campaign';
import {
  clampEternalLightCrown,
  ETERNAL_LIGHT_CROWNS,
  ETERNAL_LIGHT_MAX_STAGE,
  formatEternalLightStageId,
  getEternalLightCrownMeta,
  getEternalLightStageSealReward,
  getHighestUnlockedLightStage,
  isApexSolariusStage,
  isEternalLightStageUnlocked,
} from '../../game/eternalLight';
import {
  CastPlan,
  CompiledDefenseProfile,
  EternalLightCrown,
  EternalLightProgressState,
  WeaponItem,
} from '../../game/types';
import { AbyssalShardIcon } from '../AbyssalShardIcon';
import { BountySealIcon } from '../BountySealIcon';
import { getContractSealTooltip } from '../../game/bounties';
import type { BountyContract } from '../../game/types';
import { StampedContractsStrip } from './StampedContractsStrip';
import { ITEM_ICON_META, ItemTypeIcon } from '../ItemTypeIcon';
import { SolarSealIcon } from '../SolarSealIcon';
import { DescentLaunchBar } from './DescentLaunchBar';
import type { StratumLayout } from './descentMapLayout';

const SPIRE_MAP_URL =
  './src/assets/images/map_eternal_light_spire_1796898489753.jpg';

/**
 * Ascending serpentine coordinates from L-1 (bottom dawn gate) up to L-10 (Crown of Dawn apex).
 * Positioned to frame the central gilded spire cleanly without clipping edges.
 */
const SPIRE_NODE_COORDS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 24, y: 89 }, // L-1
  { x: 52, y: 83 }, // L-2
  { x: 75, y: 74 }, // L-3
  { x: 42, y: 66 }, // L-4
  { x: 26, y: 55 }, // L-5 (Solarius Aspect I)
  { x: 58, y: 47 }, // L-6
  { x: 76, y: 37 }, // L-7
  { x: 46, y: 29 }, // L-8
  { x: 28, y: 20 }, // L-9
  { x: 52, y: 10 }, // L-10 (Solarius Crown of Dawn)
];

const ETERNAL_LIGHT_LAYOUT: StratumLayout = {
  tierIndex: 0,
  roman: 'I',
  shortBiome: 'Eternal Light',
  elevationLabel: 'Radiant Spire',
  fullScreenImageUrl: SPIRE_MAP_URL,
  sectionTintHex: '#0B0E18',
  strokeHex: '#F6D57A',
  strokeSoftHex: 'rgba(246, 213, 122, 0.35)',
  activeBgClass: 'bg-[#241B0E]/95',
  activeBorderClass: 'border-[#F6D57A]',
  ringClass: 'ring-[#F6D57A]/60',
  medallionActiveClass:
    'bg-gradient-to-b from-[#FFF2C2] to-[#D4A048] border-[#FFFBEB] text-[#1A1205]',
  textAccentClass: 'text-[#FCE8B2]',
  ctaButtonClass: 'wh-btn-brass',
  anchor: { x: 50, y: 92 },
  stages: [
    { x: 20, y: 80 },
    { x: 40, y: 60 },
    { x: 60, y: 40 },
    { x: 80, y: 20 },
  ],
  fullScreenStages: [
    { x: 20, y: 80 },
    { x: 40, y: 60 },
    { x: 60, y: 40 },
    { x: 80, y: 20 },
  ],
};

interface EternalLightSpirePanelProps {
  lightProgress: EternalLightProgressState;
  solarSignets?: number;
  unseenMawUnlockCount?: number;
  selectedStage: StageConfig;
  equippedWeapon: WeaponItem;
  castPlan: CastPlan;
  defenseProfile: CompiledDefenseProfile;
  devHoverInfo: boolean;
  finalMawUnlocked?: boolean;
  onSelectCrown: (crown: EternalLightCrown) => void;
  onSelectStage: (stageId: string) => void;
  onLaunchStage: (stage: StageConfig) => void;
  onReturnToCampaignChart: () => void;
  onOpenFinalMaw?: () => void;
  /** Phase 4: stamped Spire contracts (badge on their stage + Serve strip). */
  activeBounties?: readonly BountyContract[];
  maxAttempts?: number;
}

export function EternalLightSpirePanel({
  lightProgress,
  solarSignets = 0,
  unseenMawUnlockCount = 0,
  selectedStage,
  equippedWeapon,
  castPlan,
  defenseProfile,
  devHoverInfo,
  finalMawUnlocked = false,
  onSelectCrown,
  onSelectStage,
  onLaunchStage,
  onReturnToCampaignChart,
  onOpenFinalMaw,
  activeBounties = [],
  maxAttempts = 1,
}: EternalLightSpirePanelProps) {
  const bountyByStageId = useMemo(() => {
    const m = new Map<string, BountyContract>();
    for (const b of activeBounties) m.set(b.stageId, b);
    return m;
  }, [activeBounties]);
  const [hoveredStageNum, setHoveredStageNum] = useState<number | null>(null);
  const [mapImgFailed, setMapImgFailed] = useState(false);

  const activeCrown = clampEternalLightCrown(
    selectedStage.lightCrown ?? lightProgress.selectedCrown
  );
  const crownMeta = getEternalLightCrownMeta(activeCrown);
  const clearedNums = lightProgress.clearedByCrown[activeCrown] ?? [];

  const stages = useMemo(() => {
    const out: StageConfig[] = [];
    for (let s = 1; s <= ETERNAL_LIGHT_MAX_STAGE; s += 1) {
      out.push(getEternalLightStageConfig(s, activeCrown));
    }
    return out;
  }, [activeCrown]);

  const activeStageNum = selectedStage.lightStageIndex ?? 1;
  const activeStage = stages[activeStageNum - 1] ?? stages[0];
  const selectedUnlocked = isEternalLightStageUnlocked(
    lightProgress,
    activeCrown,
    activeStageNum
  );
  const selectedCleared = clearedNums.includes(activeStageNum);

  const handleSwitchCrown = (nextCrown: EternalLightCrown) => {
    if (nextCrown > lightProgress.highestUnlockedCrown) return;
    onSelectCrown(nextCrown);
    const highestOpen = Math.max(
      1,
      getHighestUnlockedLightStage(lightProgress, nextCrown)
    );
    const targetNum = Math.min(activeStageNum, highestOpen);
    onSelectStage(formatEternalLightStageId(targetNum, nextCrown));
  };

  const highestUnlockedSpireNum = getHighestUnlockedLightStage(
    lightProgress,
    activeCrown
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#0B0E18]">
      <div className="relative flex-1 min-h-0 flex flex-col bg-[#0B0E18] overflow-hidden">
        {/* TOP CELESTIAL BAR + SOLAR CROWN I–V SWITCHER */}
        <div className="relative z-30 shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2 bg-[#12100C]/95 border-b border-[#F6D57A]/30">
          <div className="flex items-center gap-2.5 text-xs font-mono-tabular text-[#FCE8B2]">
            <Sparkles className="w-3.5 h-3.5 text-[#F6D57A] shrink-0" />
            <span className="font-display font-bold">
              Crown {crownMeta.roman} · {crownMeta.title}
            </span>
            <span className="hidden md:inline text-[#C7B596]">
              · {clearedNums.length}/10 · {crownMeta.sealMult.toFixed(2).replace(/\.00$/, '')}× Seals
            </span>
            <span
              title="Solar Signets — Maw-dropped keys consumed when launching L-10 Apex Solarius"
              className="inline-flex items-center gap-1 font-mono-tabular text-xs font-bold text-[#FDE047] pl-1"
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>
                {solarSignets} Signet{solarSignets === 1 ? '' : 's'}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            {ETERNAL_LIGHT_CROWNS.map((c) => {
              const unlocked = c.crown <= lightProgress.highestUnlockedCrown;
              const isSelected = c.crown === activeCrown;
              const count = (lightProgress.clearedByCrown[c.crown] ?? []).length;
              return (
                <button
                  key={c.crown}
                  type="button"
                  disabled={!unlocked}
                  title={
                    unlocked
                      ? `Crown ${c.roman}: ${c.title} (${c.sealMult}× Seals · ${count}/10 cleared)`
                      : `Clear L-10 on Crown ${ETERNAL_LIGHT_CROWNS[c.crown - 2]?.roman ?? 'I'} to unlock`
                  }
                  onClick={() => handleSwitchCrown(c.crown)}
                  className={`min-h-[32px] px-2.5 py-1 rounded font-mono-tabular text-[11px] font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    !unlocked
                      ? 'bg-[#12141E] text-[#5F6C82] border border-[#242D40] cursor-not-allowed'
                      : isSelected
                        ? 'bg-gradient-to-b from-[#FFF2C2] to-[#D4A048] text-[#191104] shadow-sm cursor-pointer'
                        : 'bg-[#1C1710] text-[#E9D7B5] border border-[#6E532E]/65 hover:border-[#F6D57A] cursor-pointer'
                  }`}
                >
                  {!unlocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                  <span>Crown {c.roman}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onReturnToCampaignChart}
              className="ml-1 min-h-[32px] px-2.5 py-1 rounded border border-[#4B5870]/70 bg-[#141A26] hover:bg-[#1E2738] font-mono-tabular text-[11px] font-semibold text-[#D8E1EE] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Campaign Chart
            </button>

            {finalMawUnlocked && onOpenFinalMaw && (
              <button
                type="button"
                onClick={onOpenFinalMaw}
                className={`min-h-[32px] px-2.5 py-1 rounded border font-mono-tabular text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  unseenMawUnlockCount > 0
                    ? 'border-[#F5C563] bg-[#112A34] hover:bg-[#163845] text-[#FFF8E7]'
                    : 'border-teal-400/70 bg-[#0B2028] hover:bg-[#11313D] text-teal-200'
                }`}
              >
                <AbyssalShardIcon className="w-3 h-3 shrink-0" />
                <span>
                  Final Maw
                  {unseenMawUnlockCount > 0 ? ` · ${unseenMawUnlockCount} New` : ''}
                </span>
              </button>
            )}
          </div>
        </div>

        {activeBounties.some((b) => b.stageId.startsWith('light-')) && (
          <div className="relative z-30 shrink-0 max-h-[34%] overflow-y-auto hangar-scroll px-3 sm:px-5 py-2 bg-[#0B0E18]/95 border-b border-[#F6D57A]/20">
            <StampedContractsStrip
              pillar="light"
              contracts={activeBounties}
              maxAttempts={maxAttempts}
              onLocate={(stageId) => {
                const parsed = /-c([1-5])$/.exec(stageId);
                if (parsed) onSelectCrown(Number(parsed[1]) as EternalLightCrown);
                onSelectStage(stageId);
              }}
              onServe={(stageId) => {
                const target = stages.find((st) => st.id === stageId) ?? getEternalLightStageConfig(
                  Number(/^light-(\d+)/.exec(stageId)?.[1] ?? 1),
                  clampEternalLightCrown(Number(/-c([1-5])$/.exec(stageId)?.[1] ?? 1))
                );
                onLaunchStage(target);
              }}
            />
          </div>
        )}

        {/* MOBILE STACKED 10-STAGE SPIRE LIST (< 640px) */}
        <div className="sm:hidden flex-1 min-h-0 overflow-y-auto p-3 space-y-2 bg-[#0B0E18]">
          {[...stages].reverse().map((stage) => {
            const sNum = stage.lightStageIndex ?? 1;
            const unlocked = isEternalLightStageUnlocked(
              lightProgress,
              activeCrown,
              sNum
            );
            const cleared = clearedNums.includes(sNum);
            const isSelected = stage.id === activeStage.id;
            const reward = getEternalLightStageSealReward(
              sNum,
              activeCrown,
              !cleared
            );

            return (
              <div key={stage.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => onSelectStage(stage.id)}
                  className={`flex-1 min-w-0 min-h-[54px] text-left rounded-lg border px-3 py-2 flex flex-col justify-center cursor-pointer ${
                    isSelected
                      ? 'bg-[#241B0E] border-[#F6D57A] ring-1 ring-[#F6D57A]/65'
                      : unlocked
                        ? 'bg-[#141724] border-[#394158]'
                        : 'bg-[#0E111B] border-[#1F2536] opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {stage.isBossStage && (
                        <Crown className="w-3.5 h-3.5 text-[#F6D57A] shrink-0" />
                      )}
                      <span className="font-mono-tabular text-xs font-bold text-[#FCE8B2] shrink-0">
                        {stage.code}
                      </span>
                      <span className="font-display text-xs font-bold text-[#FAF2E2] truncate">
                        {stage.name}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[#FCE8B2] shrink-0">
                      <SolarSealIcon size={12} />
                      <span>+{reward.totalSeals}</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1 text-[10.5px] text-[#A8B4C7]">
                    <span className="truncate inline-flex items-center gap-1">
                      {bountyByStageId.get(stage.id) && (
                        <BountySealIcon
                          variant={bountyByStageId.get(stage.id)!.variant}
                          title={getContractSealTooltip(bountyByStageId.get(stage.id)!)}
                          className="w-3 h-3 shrink-0"
                        />
                      )}
                      {bountyByStageId.get(stage.id) ? 'Contract stamped' : stage.dropBiasLabel}
                    </span>
                    <span className="font-mono-tabular shrink-0">
                      {cleared
                        ? 'Cleared'
                        : sNum === highestUnlockedSpireNum && !cleared
                          ? 'Latest Unlocked'
                          : unlocked
                            ? 'Ready'
                            : 'Locked'}
                    </span>
                  </div>
                </button>
                {isSelected && unlocked && (
                  isApexSolariusStage(sNum) && solarSignets < 1 ? (
                    onOpenFinalMaw ? (
                      <button
                        type="button"
                        onClick={onOpenFinalMaw}
                        className="min-h-[54px] px-3 rounded-lg bg-[#0B2028] border border-teal-400/75 text-teal-200 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-[#FDE047]" />
                        <span>Maw</span>
                      </button>
                    ) : (
                      <div className="min-h-[54px] px-2.5 rounded-lg bg-[#14110C] border border-[#6E532E]/60 text-[10.5px] font-mono-tabular text-[#D9BE87] inline-flex items-center justify-center shrink-0">
                        Need Signet
                      </div>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => onLaunchStage(stage)}
                      className="wh-btn-brass min-h-[54px] min-w-[78px] px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Start</span>
                    </button>
                  )
                )}
              </div>
            );
          })}
        </div>

        {/* DESKTOP ILLUSTRATED RADIANT SPIRE ASCENT CANVAS (>= 640px) */}
        <div className="hidden sm:block relative flex-1 min-h-0 w-full bg-[#0B0E18] overflow-hidden">
          {!mapImgFailed ? (
            <img
              src={SPIRE_MAP_URL}
              alt="The Eternal Light Radiant Spire ascent chart from L-1 to L-10 Crown of Dawn"
              referrerPolicy="no-referrer"
              onError={() => setMapImgFailed(true)}
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover object-center scale-[1.08] select-none pointer-events-none"
            />
          ) : (
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 18%, rgba(246, 213, 122, 0.25), rgba(11, 14, 24, 0.96) 68%)',
              }}
            />
          )}

          {/* Deep gilded twilight vignette for effortless node legibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 48%, rgba(10, 13, 24, 0.28) 0%, rgba(9, 12, 22, 0.56) 72%, rgba(7, 9, 17, 0.78) 100%)',
            }}
          />

          {/* SVG Serpentine Ascent Trail L-1 -> L-10 */}
          <svg
            viewBox="0 0 1000 625"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full z-10"
            aria-hidden="true"
          >
            {SPIRE_NODE_COORDS.slice(0, -1).map((from, idx) => {
              const to = SPIRE_NODE_COORDS[idx + 1];
              const nextStageNum = idx + 2;
              const unlocked = isEternalLightStageUnlocked(
                lightProgress,
                activeCrown,
                nextStageNum
              );
              const x1 = from.x * 10;
              const y1 = from.y * 6.25;
              const x2 = to.x * 10;
              const y2 = to.y * 6.25;
              const cx = (x1 + x2) / 2 + (idx % 2 === 0 ? 36 : -36);
              const cy = (y1 + y2) / 2;
              const d = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
              return (
                <g key={`spire-seg-${idx}`}>
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(8, 10, 18, 0.8)"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={unlocked ? '#F6D57A' : 'rgba(148, 163, 184, 0.35)'}
                    strokeWidth={unlocked ? '2.6' : '1.8'}
                    strokeDasharray={unlocked ? '8 5' : '4 6'}
                    strokeLinecap="round"
                  />
                </g>
              );
            })}
          </svg>

          {/* 10 Interactive Radiant Spire Nodes */}
          {stages.map((stage, idx) => {
            const sNum = stage.lightStageIndex ?? idx + 1;
            const pt = SPIRE_NODE_COORDS[idx];
            const unlocked = isEternalLightStageUnlocked(
              lightProgress,
              activeCrown,
              sNum
            );
            const cleared = clearedNums.includes(sNum);
            const isSelected = stage.id === activeStage.id;
            const isHovered = hoveredStageNum === sNum;
            const isBoss = Boolean(stage.isBossStage);
            const reward = getEternalLightStageSealReward(
              sNum,
              activeCrown,
              !cleared
            );
            const firstRelicAvailable =
              isBoss &&
              !lightProgress.firstClearRelicsClaimed.includes(
                `c${activeCrown}-s${sNum}`
              );

            const isFrontier = sNum === highestUnlockedSpireNum && !cleared;
            return (
              <div
                key={stage.id}
                style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                  isSelected ? 'z-35' : isHovered ? 'z-40' : isFrontier ? 'z-25' : 'z-20'
                }`}
              >
                {isFrontier && (
                  <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-30 flex items-center gap-1 px-2 py-0.5 rounded bg-[#221A0C]/95 border border-[#E5B85C]/75 text-[#FDE68A] font-display text-[10px] font-bold uppercase tracking-wider shadow-md whitespace-nowrap">
                    <Sparkles className="w-2.5 h-2.5 shrink-0 text-[#E5B85C]" />
                    <span>Next</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onSelectStage(stage.id)}
                  onDoubleClick={() => {
                    if (!unlocked) return;
                    if (isApexSolariusStage(sNum) && solarSignets < 1) return;
                    onSelectStage(stage.id);
                    onLaunchStage(stage);
                  }}
                  onMouseEnter={() => setHoveredStageNum(sNum)}
                  onMouseLeave={() =>
                    setHoveredStageNum((cur) => (cur === sNum ? null : cur))
                  }
                  className={`group rounded-lg border-2 px-2.5 py-1.5 flex items-center gap-1.5 shadow-xl shadow-black/80 transition-all cursor-pointer whitespace-nowrap ${
                    isFrontier
                      ? isSelected
                        ? 'bg-[#241B0D]/96 border-[#F5C563] ring-1 ring-[#E5B85C]/65 text-[#FFFDF5] scale-105 shadow-[0_6px_16px_rgba(229,184,92,0.22)]'
                        : 'bg-[#1D160B]/94 border-[#E5B85C]/85 text-[#FDE68A] hover:border-[#F5C563] hover:scale-105 shadow-[0_4px_12px_rgba(229,184,92,0.14)]'
                      : isSelected
                        ? isBoss
                          ? 'bg-gradient-to-b from-[#3A2810] to-[#1D1308] border-[#FFF2C2] ring-2 ring-[#F6D57A]/80 text-[#FFFDF5] scale-105'
                          : 'bg-[#241B0E]/96 border-[#F6D57A] ring-2 ring-[#F6D57A]/65 text-[#FFFDF5] scale-105'
                        : !unlocked
                          ? 'bg-[#0C101A]/85 border-[#2B354B]/75 text-[#64748B]'
                          : isBoss
                            ? 'bg-[#261B0D]/95 border-[#F6D57A]/85 text-[#FFF4D1] hover:border-[#FFF2C2] hover:scale-105'
                            : 'bg-[#121624]/92 border-[#C8A15A]/65 text-[#F4EFE6] hover:border-[#F6D57A] hover:scale-105'
                  }`}
                >
                  {isBoss ? (
                    <Crown
                      className={`w-3.5 h-3.5 shrink-0 ${
                        unlocked ? 'text-[#F6D57A]' : 'text-[#64748B]'
                      }`}
                    />
                  ) : cleared ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  ) : !unlocked ? (
                    <Lock className="w-3 h-3 text-[#64748B] shrink-0" />
                  ) : null}

                  <span className="font-mono-tabular text-xs font-bold">
                    {stage.code}
                  </span>
                  {bountyByStageId.get(stage.id) && (
                    <BountySealIcon
                      variant={bountyByStageId.get(stage.id)!.variant}
                      title={getContractSealTooltip(bountyByStageId.get(stage.id)!)}
                      className="w-3.5 h-3.5 shrink-0"
                    />
                  )}

                  <span className="hidden md:inline text-[11px] font-medium opacity-90">
                    {isBoss
                      ? sNum === 10
                        ? 'Crown of Dawn'
                        : 'Solarius I'
                      : stage.name}
                  </span>

                  {sNum === 10 && unlocked && (
                    <span
                      className={`inline-flex items-center gap-0.5 font-mono-tabular text-[10px] font-bold ${
                        solarSignets >= 1 ? 'text-[#FDE047]' : 'text-rose-300'
                      }`}
                    >
                      <KeyRound className="w-3 h-3 shrink-0" />
                      <span>1</span>
                    </span>
                  )}

                  {!isBoss && unlocked && (
                    <span
                      className={`inline-flex items-center text-[10px] ${ITEM_ICON_META[stage.dropBias].colorClass}`}
                    >
                      <ItemTypeIcon type={stage.dropBias} className="w-3 h-3" />
                    </span>
                  )}
                </button>

                {/* Inline Start button on selected node */}
                {isSelected &&
                  (unlocked ? (
                    isApexSolariusStage(sNum) && solarSignets < 1 ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenFinalMaw?.();
                        }}
                        className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 z-40 min-h-[30px] px-3 py-1 rounded-md bg-[#0B2028] hover:bg-[#11313D] border border-teal-400/80 text-[11px] font-mono-tabular font-bold text-teal-100 flex items-center gap-1.5 shadow-xl shadow-black/90 cursor-pointer whitespace-nowrap"
                      >
                        <KeyRound className="w-3 h-3 text-[#FDE047] shrink-0" />
                        <span>Need 1 Signet · Maw</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onLaunchStage(stage);
                        }}
                        className="wh-btn-brass absolute top-full left-1/2 -translate-x-1/2 mt-1.5 z-40 min-h-[30px] px-3.5 py-1 rounded-md text-[11px] font-bold tracking-wide flex items-center gap-1.5 shadow-xl shadow-black/90 cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3 h-3 fill-current shrink-0" />
                        <span>
                          {isApexSolariusStage(sNum)
                            ? 'Start L-10 (1 Signet)'
                            : bountyByStageId.get(stage.id)
                              ? `Serve contract · ${stage.code}`
                              : `Start ${stage.code}`}
                        </span>
                      </button>
                    )
                  ) : (
                    <div className="pointer-events-none absolute top-full left-1/2 -translate-x-1/2 mt-1.5 z-40 px-2.5 py-1 rounded-md bg-[#0B0F1A]/95 border border-[#2C364D] text-[10px] font-mono-tabular font-semibold text-[#8B98AE] flex items-center gap-1 whitespace-nowrap">
                      <Lock className="w-2.5 h-2.5 shrink-0" />
                      <span>Clear L-{sNum - 1}</span>
                    </div>
                  ))}

                {/* Hover Tooltip */}
                {isHovered && !isSelected && (
                  <div
                    className={`pointer-events-none absolute w-[240px] rounded-lg bg-[#0A0E17]/97 border border-[#F6D57A]/60 px-3 py-2 text-[11px] text-[#E7DEC9] shadow-2xl shadow-black/90 space-y-1 ${
                      pt.y < 32 ? 'top-full mt-2' : 'bottom-full mb-2'
                    } ${pt.x > 65 ? 'right-0' : pt.x < 35 ? 'left-0' : 'left-1/2 -translate-x-1/2'}`}
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold text-[#FFF6DC]">
                      <span>
                        {stage.code} · {stage.name}
                      </span>
                      {devHoverInfo && (
                        <span className="font-mono-tabular text-[10px] text-sky-300">
                          Lv {stage.areaLevel}
                        </span>
                      )}
                    </div>
                    <div className="text-[#CBD5E1]">{stage.dropBiasDetail}</div>
                    <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10.5px] text-[#FCE8B2] pt-0.5 border-t border-[#F6D57A]/20">
                      <span className="inline-flex items-center gap-1">
                        <SolarSealIcon size={11} />
                        <span>+{reward.totalSeals} Seals</span>
                      </span>
                      <span>
                        {firstRelicAvailable
                          ? '1st Clear: Guaranteed Relic'
                          : cleared
                            ? 'Cleared'
                            : unlocked
                              ? '1st Clear Bonus'
                              : 'Locked'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* BOTTOM LAUNCH BRIEFING BAR */}
        <DescentLaunchBar
          layout={ETERNAL_LIGHT_LAYOUT}
          selectedStage={activeStage}
          selectedUnlocked={selectedUnlocked}
          selectedCleared={selectedCleared}
          lightProgress={lightProgress}
          solarSignets={solarSignets}
          onOpenFinalMaw={onOpenFinalMaw}
          equippedWeapon={equippedWeapon}
          castPlan={castPlan}
          defenseProfile={defenseProfile}
          devHoverInfo={devHoverInfo}
          onLaunchStage={onLaunchStage}
        />
      </div>
    </div>
  );
}
