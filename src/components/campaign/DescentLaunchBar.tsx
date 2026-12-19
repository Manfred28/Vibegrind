import { AlertTriangle, KeyRound, Lock, Play, RotateCcw } from 'lucide-react';
import {
  BOUNTY_MUTATORS,
  BOUNTY_VARIANT_LABELS,
  getContractIssuer,
  getContractSealTooltip,
  getContractVariantLabel,
} from '../../game/bounties';
import { FACTIONS } from '../../game/factions';
import { ActConfig, isStageUnlocked, StageConfig } from '../../game/campaign';
import { summarizeVoidDecay } from '../../game/chainCompiler';
import {
  clampEternalLightCrown,
  getEternalLightCrownMeta,
  getEternalLightStageSealReward,
  isApexSolariusStage,
} from '../../game/eternalLight';
import { ENDLESS_DARK_LEVEL_CAP } from '../../game/progression';
import {
  BountyContract,
  CastPlan,
  CompiledDefenseProfile,
  EternalLightProgressState,
  RARITY_META,
  WeaponItem,
} from '../../game/types';
import { BountySealIcon } from '../BountySealIcon';
import { FactionIssuerBadge } from '../FactionCrest';
import { WeaponIcon } from '../hangar/WeaponIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemRarityBadge } from '../ItemRarityBadge';
import { ITEM_ICON_META, ItemTypeIcon } from '../ItemTypeIcon';
import { SolarSealIcon } from '../SolarSealIcon';
import type { StratumLayout } from './descentMapLayout';

export interface DescentLaunchBarProps {
  layout: StratumLayout;
  selectedStage: StageConfig;
  selectedUnlocked: boolean;
  selectedCleared: boolean;
  activeBounty?: BountyContract | null;
  maxBountyAttempts?: number;
  lightProgress?: EternalLightProgressState;
  solarSignets?: number;
  onOpenFinalMaw?: () => void;
  equippedWeapon: WeaponItem;
  castPlan: CastPlan;
  defenseProfile: CompiledDefenseProfile;
  devHoverInfo: boolean;
  showExtraDetails?: boolean;
  onLaunchStage: (stage: StageConfig) => void;
}

export function DescentLaunchBar({
  layout,
  selectedStage,
  selectedUnlocked,
  selectedCleared,
  activeBounty = null,
  maxBountyAttempts = 1,
  lightProgress,
  solarSignets = 0,
  onOpenFinalMaw,
  equippedWeapon,
  castPlan,
  defenseProfile,
  devHoverInfo,
  showExtraDetails = false,
  onLaunchStage,
}: DescentLaunchBarProps) {
  const weaponMeta = RARITY_META[equippedWeapon.rarity];
  const chaseCap = selectedStage.isEndlessDark ? ENDLESS_DARK_LEVEL_CAP : 999;
  const chaseMin = Math.min(chaseCap, selectedStage.areaLevel + selectedStage.finaleChaseBonusMin);
  const chaseMax = Math.min(chaseCap, selectedStage.areaLevel + selectedStage.finaleChaseBonusMax);
  const bountyMeta = activeBounty
    ? getContractVariantLabel(activeBounty)
    : null;
  const bountyIssuer = activeBounty ? getContractIssuer(activeBounty) : null;
  const voidDecay = summarizeVoidDecay(castPlan.slotCalibrationLag);

  const isLightStage = Boolean(selectedStage.isEternalLight);
  const lightCrown = clampEternalLightCrown(
    selectedStage.lightCrown ?? lightProgress?.selectedCrown ?? 1
  );
  const lightCrownMeta = isLightStage ? getEternalLightCrownMeta(lightCrown) : null;
  const lightStageNum = selectedStage.lightStageIndex ?? 1;
  const lightSealReward = isLightStage
    ? getEternalLightStageSealReward(lightStageNum, lightCrown, !selectedCleared)
    : null;
  const lightFirstClearRelic =
    isLightStage &&
    selectedStage.isBossStage &&
    !(lightProgress?.firstClearRelicsClaimed ?? []).includes(
      `c${lightCrown}-s${lightStageNum}`
    );
  const isApexSignetGated = isLightStage && isApexSolariusStage(lightStageNum);
  const missingSolarSignet = isApexSignetGated && solarSignets < 1;

  const bountyCtaClass =
    activeBounty?.variant === 'double_boss'
      ? 'wh-btn-arcane'
      : 'wh-btn-crimson';

  return (
    <div
      className={`relative z-20 border-t px-3.5 sm:px-5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
        activeBounty
          ? 'bg-[#140E1A]/96 border-rose-500/55'
          : isLightStage
            ? 'bg-[#14110B]/96 border-[#F6D57A]/55'
            : 'bg-[#0D111A]/96 border-[#C49A52]/45'
      }`}
    >
      {/* Left: Selected Stage Briefing + Drop Bonus / Bounty Stakes */}
      <div className="min-w-0 flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          {activeBounty && bountyMeta && (
            <span className="inline-flex items-center gap-1.5">
              <BountySealIcon
                variant={activeBounty.variant}
                className="w-5 h-5 shrink-0"
                title={getContractSealTooltip(activeBounty)}
              />
              <span
                className="font-mono-tabular text-[10.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#230E1A] border border-rose-400/60"
                style={{ color: bountyMeta.accentHex }}
              >
                BOUNTY
              </span>
              {activeBounty.variant !== 'standard' && (
                <span
                  className="font-mono-tabular text-[10.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#150E20]/85 border"
                  style={{
                    borderColor: `${bountyMeta.accentHex}80`,
                    color: bountyMeta.accentHex,
                  }}
                >
                  {bountyMeta.badge}
                </span>
              )}
            </span>
          )}
          <span
            className={`font-mono-tabular text-xs font-bold ${layout.textAccentClass}`}
          >
            {isLightStage && lightCrownMeta
              ? `CROWN ${lightCrownMeta.roman} · ${selectedStage.code}`
              : selectedStage.isEndlessDark
                ? `DEPTH ${selectedStage.code}`
                : `STAGE ${selectedStage.code}`}
          </span>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#F7F1E5] leading-tight">
            {selectedStage.name}
          </h2>
          {devHoverInfo && !activeBounty && (
            <span className="font-mono-tabular text-xs text-sky-300">
              Lv {selectedStage.areaLevel}
            </span>
          )}
          {!activeBounty && selectedStage.isEndlessDark && selectedStage.bossEvolutionTier && (
            <span className="font-mono-tabular text-xs text-[#D8B4FE]">
              · Nyx Form {['', 'I', 'II', 'III', 'IV', 'V'][selectedStage.bossEvolutionTier]}
            </span>
          )}
          {!activeBounty && selectedCleared && (
            <span className="text-xs font-semibold text-emerald-300">
              · Cleared
            </span>
          )}
        </div>

        {activeBounty && bountyMeta ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span
              className="font-semibold"
              style={{ color: BOUNTY_MUTATORS[activeBounty.mutatorId].accentHex }}
            >
              {BOUNTY_MUTATORS[activeBounty.mutatorId].name}
            </span>
            <span className="text-[#CBD5E1]">
              · {BOUNTY_MUTATORS[activeBounty.mutatorId].shortRule}
            </span>
            {bountyIssuer && (
              <FactionIssuerBadge
                crestId={FACTIONS[bountyIssuer.factionId].crestId}
                issuerName={bountyIssuer.issuerName}
                accentHex={bountyIssuer.accentHex}
                markName={activeBounty.markName}
              />
            )}
            <span className="text-rose-200/85 font-medium">
              · Locked Loadout · Escrow Loot ·{' '}
              {(() => {
                const maxTries = Math.max(1, maxBountyAttempts);
                const triesLeft = Math.max(
                  1,
                  maxTries - Math.max(0, activeBounty.failedAttempts ?? 0)
                );
                if (maxTries <= 1) return 'One Attempt';
                return triesLeft === maxTries
                  ? `${maxTries} Attempts`
                  : `Final Attempt (${triesLeft}/${maxTries} left)`;
              })()}
            </span>
            {devHoverInfo && activeBounty.companionBossKind && (
              <span className="font-mono-tabular text-[11px] text-sky-300">
                · Dev: +{activeBounty.companionBossKind}
              </span>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <ItemTypeIcon
                type={selectedStage.dropBias}
                className="w-3.5 h-3.5"
              />
              <span className="text-[#CBD5E1]">{selectedStage.dropBiasDetail}</span>
            </span>
            {isLightStage && lightSealReward && (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[#FCE8B2]">
                <span>·</span>
                <SolarSealIcon size={12} />
                <span>
                  +{lightSealReward.totalSeals} Seals
                  {lightSealReward.firstClearBonus > 0 ? ' (incl. 1st Clear)' : ''}
                </span>
              </span>
            )}
            {isApexSignetGated && (
              <span
                className={`inline-flex items-center gap-1 font-mono-tabular text-[11px] font-bold ${
                  missingSolarSignet ? 'text-rose-300' : 'text-[#FDE047]'
                }`}
              >
                <span>·</span>
                <KeyRound className="w-3 h-3 shrink-0" />
                <span>
                  1 Solar Signet Key (Have {solarSignets})
                </span>
              </span>
            )}
            {lightFirstClearRelic && (
              <span className="font-mono-tabular text-[11px] font-semibold text-emerald-300">
                · 1st Clear: Guaranteed Keystone Relic
              </span>
            )}
            {selectedStage.tier2PackLabel && (
              <span className="font-mono-tabular text-[11px] text-[#E5C17B]">
                · {selectedStage.tier2PackLabel}
              </span>
            )}
            {devHoverInfo && (
              <span className="font-mono-tabular text-[11px] text-sky-300">
                · Chase{' '}
                {Math.round(selectedStage.finalePlusOneChance * 100)}% → iLvl{' '}
                {chaseMin === chaseMax ? chaseMax : `${chaseMin}–${chaseMax}`}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Right: Compact Loadout Snapshot + Secondary Quick-Launch */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between md:justify-end gap-3 shrink-0">
        <div className="flex flex-col items-start md:items-end text-[11px] leading-tight md:pr-3 md:border-r md:border-[#253044]">
          <div className="flex items-center gap-1.5">
            <WeaponIcon archetypeId={equippedWeapon.archetypeId} size={18} />
            <span className={`font-semibold max-w-[165px] truncate ${weaponMeta.textClass}`}>
              {equippedWeapon.name}
            </span>
            <ItemLevelBadge level={equippedWeapon.itemLevel} size="xs" />
            <ItemRarityBadge
              rarity={equippedWeapon.rarity}
              size="2xs"
              variant="short"
            />
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono-tabular text-[#9AA5B8]">
            <ItemTypeIcon type="defense" className="w-3 h-3" />
            <span>
              {defenseProfile.maxHull} Hull
              {defenseProfile.maxShield > 0 ? ` · ${defenseProfile.maxShield} Shield` : ''}
              {showExtraDetails && (
                <>
                  {' '}·{' '}
                  <span title="Firing chain blocks per volley — configure in Hangar → Weapons">
                    {castPlan.blocks.length}{' '}
                    {castPlan.blocks.length === 1 ? 'chain' : 'chains'}
                  </span>
                </>
              )}
            </span>
            {voidDecay.decayedSlotCount > 0 && (
              <span
                title={`${voidDecay.decayedSlotCount} equipped module${voidDecay.decayedSlotCount === 1 ? '' : 's'} suffering Endless Dark Void-Decay (total -${voidDecay.totalDecayPct}%) — inspect Hangar to upgrade or replace`}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2B0E47]/95 border border-purple-400 text-[10px] font-bold text-purple-100 shadow-[0_0_10px_rgba(168,85,247,0.45)]"
              >
                <AlertTriangle className="w-2.5 h-2.5 text-fuchsia-300 shrink-0" />
                <span>
                  Void-Decay -{voidDecay.totalDecayPct}% ({voidDecay.decayedSlotCount})
                </span>
              </span>
            )}
          </div>
        </div>

        {activeBounty && selectedUnlocked ? (
          <button
            type="button"
            onClick={() => onLaunchStage(selectedStage)}
            className={`min-h-[42px] px-4 py-2 rounded-lg font-display font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${bountyCtaClass}`}
          >
            <BountySealIcon
              variant={activeBounty.variant}
              className="w-4 h-4 shrink-0"
            />
            <span>Start Bounty</span>
          </button>
        ) : selectedUnlocked && missingSolarSignet ? (
          onOpenFinalMaw ? (
            <button
              type="button"
              onClick={onOpenFinalMaw}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0D2730] hover:bg-[#133845] border border-teal-400/80 font-display font-bold text-xs sm:text-sm tracking-wide text-teal-100 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#FDE047] shrink-0" />
              <span>Farm Signets in Final Maw</span>
            </button>
          ) : (
            <div className="min-h-[42px] px-3.5 py-2 rounded-lg bg-[#1A130D] border border-rose-400/55 text-xs font-mono-tabular text-rose-200 flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0">
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>Requires 1 Solar Signet</span>
            </div>
          )
        ) : selectedUnlocked ? (
          <button
            type="button"
            onClick={() => onLaunchStage(selectedStage)}
            title={`Start ${selectedStage.isEndlessDark ? 'Depth' : 'Stage'} ${selectedStage.code} · ${selectedStage.dropBiasDetail}`}
            className="wh-btn-brass min-h-[42px] px-4 py-2 rounded-lg font-display font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            {selectedCleared ? (
              <RotateCcw className="w-3.5 h-3.5 text-[#231405]" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current text-[#231405]" />
            )}
            <span>
              {isApexSignetGated ? `Start ${selectedStage.code} (1 Signet)` : `Start ${selectedStage.code}`}
            </span>
          </button>
        ) : (
          <div className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#121824] border border-[#283246] text-xs text-[#9AA5B8] flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Clear previous stage to unlock</span>
          </div>
        )}
      </div>
    </div>
  );
}

export interface MobileDarkStratumTab {
  stratum: number;
  roman: string;
  chipLabel: string;
  firstStageId: string;
  medallionActiveClass: string;
  isActive: boolean;
}

export interface DescentMobileStageGridProps {
  stratumActs: Array<{ layout: StratumLayout; act: ActConfig }>;
  selectedAct: number;
  isEndlessSelected: boolean;
  darkStrataTabs?: MobileDarkStratumTab[];
  stages: StageConfig[];
  layout: StratumLayout;
  highestUnlockedAct: number;
  clearedStageIds: string[];
  selectedStageId: string;
  frontierStageId?: string;
  bountyByStageId?: Map<string, BountyContract>;
  onSelectAct: (actNumber: number) => void;
  onSelectStage: (stageId: string) => void;
  onLaunchStage: (stage: StageConfig) => void;
}

export function DescentMobileStageGrid({
  stratumActs,
  selectedAct,
  isEndlessSelected,
  darkStrataTabs = [],
  stages,
  layout,
  highestUnlockedAct,
  clearedStageIds,
  selectedStageId,
  frontierStageId,
  bountyByStageId,
  onSelectAct,
  onSelectStage,
  onLaunchStage,
}: DescentMobileStageGridProps) {
  return (
    <div className="sm:hidden flex-1 min-h-0 overflow-y-auto p-3 space-y-3 bg-[#090D18]">
      {/* Act Sections Selector (2x2 grid, >= 48px touch targets, zero overlap) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#C8BCA6]">
          <span>Campaign Acts</span>
          <span>
            {isEndlessSelected
              ? 'Endless Dark'
              : `Act ${selectedAct} · ${layout.shortBiome}`}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Campaign Acts">
          {stratumActs.map(({ layout: actLayout, act }) => {
            const actUnlocked = act.actNumber <= highestUnlockedAct;
            const isSelectedAct = !isEndlessSelected && act.actNumber === selectedAct;
            const clearedCount = act.stages.filter((s) =>
              clearedStageIds.includes(s.id)
            ).length;

            return (
              <button
                key={`mob-act-${act.actNumber}`}
                type="button"
                disabled={!actUnlocked}
                aria-pressed={isSelectedAct}
                onClick={() => onSelectAct(act.actNumber)}
                className={`min-h-[52px] w-full text-left rounded-lg border px-2.5 py-2 flex items-center gap-2 transition-colors ${
                  !actUnlocked
                    ? 'bg-[#0C1018] border-[#1F2737] text-[#64748B] cursor-not-allowed opacity-75'
                    : isSelectedAct
                      ? `${actLayout.activeBgClass} ${actLayout.activeBorderClass} ring-1 ${actLayout.ringClass} text-[#F7F1E5] cursor-pointer`
                      : 'bg-[#111622] border-[#2C364A] hover:border-[#C8A15A]/70 text-[#E2E8F0] cursor-pointer'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full border flex items-center justify-center font-display text-xs font-bold shrink-0 ${
                    !actUnlocked
                      ? 'bg-[#121620] border-[#334155] text-[#64748B]'
                      : isSelectedAct
                        ? actLayout.medallionActiveClass
                        : 'bg-[#181E2C] border-[#B89252]/70 text-[#F4EFE6]'
                  }`}
                >
                  {!actUnlocked ? (
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <span>{actLayout.roman}</span>
                  )}
                </span>
                <span className="min-w-0 flex-1 flex flex-col">
                  <span className="flex items-center justify-between gap-1 text-xs font-bold leading-tight">
                    <span>Act {act.actNumber}</span>
                    <span className="font-mono-tabular text-[10px] font-medium opacity-80">
                      {actUnlocked ? `${clearedCount}/4` : 'Locked'}
                    </span>
                  </span>
                  <span className="text-[10.5px] leading-tight opacity-85 truncate mt-0.5">
                    {actLayout.shortBiome}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Endless Dark Strata Quick Switcher (when unlocked) */}
        {darkStrataTabs.length > 0 && (
          <div className="pt-1 flex items-center gap-1.5 overflow-x-auto">
            {darkStrataTabs.map((tab) => (
              <button
                key={`mob-dark-${tab.stratum}`}
                type="button"
                aria-pressed={tab.isActive}
                onClick={() => onSelectStage(tab.firstStageId)}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg border font-mono-tabular text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab.isActive
                    ? tab.medallionActiveClass
                    : 'bg-[#101424] border-[#2C3552] text-[#CBD5E1] hover:border-indigo-400/70'
                }`}
              >
                Dark {tab.roman} ({tab.chipLabel})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Stacked Stage Selector (full-width readable rows, >= 48px touch targets, zero overlap) */}
      <div className="space-y-2" role="list" aria-label="Stages">
        {stages.map((stage) => {
          const unlocked = isStageUnlocked(
            stage,
            highestUnlockedAct,
            clearedStageIds
          );
          const cleared = clearedStageIds.includes(stage.id);
          const isSelected = stage.id === selectedStageId;
          const isFrontier = Boolean(
            frontierStageId && stage.id === frontierStageId && !cleared
          );
          const bounty = bountyByStageId?.get(stage.id) ?? null;

          const bountyBtnClass =
            bounty?.variant === 'double_boss'
              ? 'wh-btn-arcane'
              : 'wh-btn-crimson';

          return (
            <div
              key={`mob-${stage.id}`}
              role="listitem"
              className="flex items-stretch gap-2"
            >
              <button
                type="button"
                data-mobile-stage-id={stage.id}
                aria-pressed={isSelected}
                onClick={() => onSelectStage(stage.id)}
                className={`flex-1 min-w-0 min-h-[54px] text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer flex flex-col justify-center ${
                  bounty
                    ? isSelected
                      ? 'bg-[#22111D] border-rose-400 ring-1 ring-rose-500/60'
                      : 'bg-[#190F18] border-rose-500/70'
                    : isSelected
                      ? `${layout.activeBgClass} ${layout.activeBorderClass} ring-1 ${layout.ringClass}`
                      : isFrontier
                        ? 'bg-[#1A1610] border-[#F5B041]/85'
                        : unlocked
                          ? 'bg-[#121824] border-[#293448]'
                          : 'bg-[#0E131D] border-[#1F2636] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {bounty && (
                      <BountySealIcon
                        variant={bounty.variant}
                        className="w-3.5 h-3.5 shrink-0"
                        title={getContractSealTooltip(bounty)}
                      />
                    )}
                    <span
                      className={`font-mono-tabular text-xs font-bold shrink-0 ${
                        bounty
                          ? 'text-[#FFFBEB]'
                          : isSelected
                            ? layout.textAccentClass
                            : 'text-[#D8CFC0]'
                      }`}
                    >
                      {stage.code}
                    </span>
                    <span className="font-display text-[13px] font-bold text-[#F4EFE6] truncate">
                      {stage.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {bounty ? (
                      <span
                        className="font-mono-tabular text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#0A0810]/85 border border-white/15"
                        style={{
                          color: BOUNTY_VARIANT_LABELS[bounty.variant].accentHex,
                        }}
                      >
                        {bounty.variant === 'standard'
                          ? 'BOUNTY'
                          : getContractVariantLabel(bounty).badge}
                      </span>
                    ) : isFrontier ? (
                      <span className="font-display text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-[#FDE047] text-[#140C03] leading-none shadow-[0_0_12px_rgba(250,204,21,0.55)]">
                        NEXT
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-0.5 font-mono-tabular text-[10.5px] font-semibold ${ITEM_ICON_META[stage.dropBias].colorClass}`}
                      >
                        <span>+</span>
                        <ItemTypeIcon type={stage.dropBias} className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-[#9AA5B8]">
                  <span
                    className="truncate font-medium"
                    style={
                      bounty
                        ? { color: BOUNTY_MUTATORS[bounty.mutatorId].accentHex }
                        : undefined
                    }
                  >
                    {bounty
                      ? BOUNTY_MUTATORS[bounty.mutatorId].name
                      : stage.dropBiasLabel}
                  </span>
                  <span
                    className={`font-mono-tabular shrink-0 ${
                      cleared
                        ? 'text-emerald-300 font-semibold'
                        : isFrontier
                          ? 'text-[#FDE047] font-bold'
                          : ''
                    }`}
                  >
                    {bounty
                      ? '1 Try'
                      : cleared
                        ? 'Cleared'
                        : isFrontier
                          ? 'Latest Unlocked'
                          : unlocked
                            ? 'Ready'
                            : 'Locked'}
                  </span>
                </div>
              </button>

              {isSelected &&
                (unlocked ? (
                  <button
                    type="button"
                    onClick={() => onLaunchStage(stage)}
                    className={`min-h-[54px] min-w-[84px] px-3.5 py-2 rounded-lg text-xs font-display font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                      bounty ? bountyBtnClass : 'wh-btn-brass'
                    }`}
                  >
                    {bounty ? (
                      <BountySealIcon
                        variant={bounty.variant}
                        className="w-3.5 h-3.5 shrink-0"
                      />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    )}
                    <span>{bounty ? 'Bounty' : 'Start'}</span>
                  </button>
                ) : (
                  <div className="min-h-[54px] min-w-[84px] px-3 py-2 rounded-lg bg-[#0F1420] border border-[#263044] text-[11px] text-[#8E9BB0] flex items-center justify-center gap-1 shrink-0">
                    <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Locked</span>
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
