import { useEffect, useState } from 'react';
import { ArrowDownCircle, Compass, Lock, LogOut, Pause, RotateCcw, Volume2, VolumeX, Wrench } from 'lucide-react';
import { MAW_BARGAIN_SPECS, MAW_MUTATION_SPECS } from '../game/mawDeepEvents';
import { getMawShardDepthMultiplier, MAW_TAUNT_TIERS } from '../game/mawUpgrades';
import {
  isStageOneComboHalfCollected,
  isStageOneComboTutorialReady,
} from '../game/tutorialTriggers';
import {
  CastPlan,
  HudSnapshot,
  MawBargainId,
  ModuleItem,
  PickupToast,
  RARITY_META,
  SortieMode,
  WeaponItem,
} from '../game/types';
import type { ActiveRadioDisplay } from '../hooks/useRadioChatter';
import { HudEncounterStrip } from './hud/HudEncounterStrip';
import { HudOrdnanceStrip } from './hud/HudOrdnanceStrip';
import { ItemLevelBadge } from './ItemLevelBadge';
import { ItemRarityBadge } from './ItemRarityBadge';
import { RadioChatterOverlay } from './RadioChatterOverlay';
import { SpotlightTutorialOverlay } from './SpotlightTutorialOverlay';

interface HudOverlayProps {
  hud: HudSnapshot;
  weapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  castPlan: CastPlan;
  sortieMode: SortieMode;
  muted: boolean;
  autoAimEnabled: boolean;
  isTouchDevice: boolean;
  toasts: PickupToast[];
  onOpenHangar: () => void;
  onOpenBazaar?: () => void;
  onAdvanceBazaarWave?: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onFinishBossLootEarly: () => void;
  showTutorial?: boolean;
  onSkipTutorial?: () => void;
  showDefenseTutorial?: boolean;
  onSkipDefenseTutorial?: () => void;
  showArmorTutorial?: boolean;
  onDismissArmorTutorial?: () => void;
  showBulletVisibilityTip?: boolean;
  onDismissBulletVisibilityTip?: () => void;
  isPlaying?: boolean;
  activeChatter: ActiveRadioDisplay | null;
  /** Called when an in-combat briefing banner appears/disappears so radio chatter can wait behind it. */
  onBriefingVisibleChange?: (visible: boolean) => void;
  onDismissChatter: () => void;
  onSandboxJumpPhase?: (phase: 1 | 2 | 3) => void;
  onSandboxRestart?: () => void;
  onContinueMawDeeper?: (bargainId?: MawBargainId) => void;
  onExtractFromMaw?: () => void;
  showExtraDetails?: boolean;
}

export function HudOverlay({
  hud,
  weapon,
  openSlots,
  castPlan,
  sortieMode,
  muted,
  autoAimEnabled,
  isTouchDevice,
  toasts,
  onOpenHangar,
  onOpenBazaar,
  onAdvanceBazaarWave,
  onTogglePause,
  onToggleMute,
  onFinishBossLootEarly,
  showTutorial = false,
  onSkipTutorial,
  showDefenseTutorial = false,
  onSkipDefenseTutorial,
  showArmorTutorial = false,
  onDismissArmorTutorial,
  showBulletVisibilityTip = false,
  onDismissBulletVisibilityTip,
  isPlaying = true,
  activeChatter,
  onBriefingVisibleChange,
  onDismissChatter,
  onSandboxJumpPhase,
  onSandboxRestart,
  onContinueMawDeeper,
  onExtractFromMaw,
  showExtraDetails = false,
}: HudOverlayProps) {
  const [selectedBargain, setSelectedBargain] = useState<MawBargainId | null>(null);
  const awaitingMawDecision = Boolean(hud.mawInfo?.awaitingBossDecision);
  useEffect(() => {
    if (!awaitingMawDecision) {
      setSelectedBargain(null);
    }
  }, [awaitingMawDecision]);

  const hpPct =
    hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 0;
  const esPct =
    hud.maxShield > 0
      ? Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100))
      : 0;
  const hullStateColor =
    hpPct <= 25
      ? 'text-rose-400'
      : hpPct <= 55
        ? 'text-amber-300'
        : 'text-[#F4EFE6]';

  const showTutorialBanner =
    showTutorial && hud.stageId === 'act1-1' && !hud.boss && hud.bossLootWindowSec <= 0;

  const showDefenseTutorialBanner =
    !showTutorialBanner &&
    showDefenseTutorial &&
    !hud.boss &&
    hud.bossLootWindowSec <= 0;

  const showArmorTutorialBanner =
    !showTutorialBanner &&
    !showDefenseTutorialBanner &&
    showArmorTutorial &&
    !hud.boss &&
    hud.bossLootWindowSec <= 0;

  const showBulletVisibilityBanner =
    !showTutorialBanner &&
    !showDefenseTutorialBanner &&
    !showArmorTutorialBanner &&
    showBulletVisibilityTip &&
    !hud.boss &&
    hud.bossLootWindowSec <= 0;

  const stageOneComboReady = isStageOneComboTutorialReady(hud);
  const stageOneComboHalfCollected = isStageOneComboHalfCollected(hud);

  const hangarHighlightAccent: 'sky' | 'emerald' | 'cyan' | null =
    showTutorialBanner && stageOneComboReady
      ? 'sky'
      : showDefenseTutorialBanner
        ? 'emerald'
        : showBulletVisibilityBanner
          ? 'cyan'
          : null;

  const tutorialStepText = stageOneComboReady
    ? isTouchDevice
      ? 'On Hit trigger collected! Tap Hangar to replace On Kill and chain Rivet Bolt → On Hit → Arc Spark.'
      : 'On Hit trigger collected! Press Tab (or click Hangar) to replace On Kill and chain Rivet Bolt → On Hit → Arc Spark.'
    : stageOneComboHalfCollected
      ? 'Grab the glowing module crate in the sky to continue your upgrade.'
      : hud.dropsOnField > 0
        ? 'On Hit trigger crate in the sky! Fly directly over the glowing crate to scoop it.'
        : isTouchDevice
          ? 'Drag to fly & hold auto-fire. Down scouts to drop an On Hit trigger upgrade.'
          : 'Fly with WASD / Arrows & aim with cursor (or press Q for Auto-Aim). Down scouts to drop an On Hit trigger.';

  const defenseTutorialStepText = isTouchDevice
    ? 'Energy Shield cube ready! Tap Hangar → Defense to bolt your Shield Coil into the bulkhead.'
    : 'Energy Shield cube ready! Press Tab → Defense to bolt your Shield Coil into the bulkhead.';

  const armorTutorialStepText =
    (hud.stageArmorBreaks ?? 0) > 0
      ? 'Armor Broken! Shattered foes take bonus damage from all sources for a short burst window — Piercing Tip (PRC) cracks Armor Shells fastest.'
      : 'Silver Armor Shells reduce incoming damage. Shatter them to trigger an Armor-Broken burst window — Piercing Tip (PRC) shreds Armor fastest.';

  const anyBriefingBanner =
    showTutorialBanner ||
    showDefenseTutorialBanner ||
    showArmorTutorialBanner ||
    showBulletVisibilityBanner;
  useEffect(() => {
    onBriefingVisibleChange?.(anyBriefingBanner);
  }, [anyBriefingBanner, onBriefingVisibleChange]);
  useEffect(() => () => onBriefingVisibleChange?.(false), [onBriefingVisibleChange]);

  const hasActiveBoss = Boolean(
    (hud.bosses && hud.bosses.length > 0) || hud.boss
  );

  const hasEncounterStrip = Boolean(
    hasActiveBoss ||
      hud.bountyInfo ||
      hud.awaitingBazaarWaveAdvance ||
      (!hasActiveBoss && hud.waveModifier && hud.bossLootWindowSec <= 0) ||
      hud.bossLootWindowSec > 0 ||
      (hud.waveBannerText && hud.bossLootWindowSec <= 0 && !hasActiveBoss) ||
      showTutorialBanner ||
      showDefenseTutorialBanner ||
      showArmorTutorialBanner ||
      showBulletVisibilityBanner
  );

  const encounterStripProps = {
    hud,
    isTouchDevice,
    showTutorialBanner,
    showDefenseTutorialBanner,
    showArmorTutorialBanner,
    showBulletVisibilityBanner,
    tutorialStepText,
    defenseTutorialStepText,
    armorTutorialStepText,
    onOpenHangar,
    onOpenBazaar,
    onAdvanceBazaarWave,
    onFinishBossLootEarly,
    onSkipTutorial,
    onSkipDefenseTutorial,
    onDismissArmorTutorial,
    onDismissBulletVisibilityTip,
    showExtraDetails,
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-1.5 sm:p-2.5 select-none">
      {/* TOP STACK: Row 1 (Compact Defense Left · Desktop Center · Actions Right) + Row 2 (Mobile Encounter Bar) */}
      <div className="flex flex-col">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          {/* Top-Left Cluster: Ultra-compact translucent edge-hugging status bar */}
          <div
            className={`bg-[#0B101B]/82 backdrop-blur-[2px] border border-[#D4A048]/30 rounded-md px-2 py-1.5 flex-1 min-w-0 max-w-[216px] sm:flex-none sm:w-[234px] transition-opacity duration-200 ${
              hud.hudDangerTopLeft ? 'opacity-35' : 'opacity-100'
            }`}
          >
            {/* Line 1: Stage Code · Lv · Wave · Hostiles */}
            <div className="flex items-center justify-between gap-1.5 text-[10.5px] font-mono-tabular leading-none mb-1">
              <span className="text-[#F4EFE6] font-semibold truncate">
                {hud.mawInfo
                  ? `MAW M-${hud.mawInfo.depth} · Lv${hud.mawInfo.areaLevel}`
                  : hud.lightInfo
                    ? `L-${hud.lightInfo.stageNum} · C${hud.lightInfo.crownRoman} · Lv${hud.lightInfo.areaLevel}`
                    : `${hud.stageLabel.split(' ')[0]} · Lv${hud.waveEnemyLevel}`}
              </span>
              <span className="text-[#CBD5E1] shrink-0" title="Current wave and enemies remaining">
                Wave {hud.wave}/{hud.totalWaves} ·{' '}
                <strong className="text-[#F4EFE6] font-semibold">
                  {hud.enemiesRemaining} left
                </strong>
              </span>
            </div>
            {hud.mawInfo && (
              <div className="space-y-0.5 mb-1">
                <div className="flex items-center justify-between gap-1 text-[9.5px] font-mono-tabular leading-none text-teal-200">
                  <span>
                    +{hud.mawInfo.shardsThisRun.toLocaleString()} Shards
                    {(hud.mawInfo.signetsThisRun ?? 0) > 0 && (
                      <span className="text-[#FDE047]">
                        {' '}· +{hud.mawInfo.signetsThisRun} Signet
                      </span>
                    )}
                  </span>
                  <span className="text-[#F5C563]">
                    {hud.mawInfo.tauntTier > 0
                      ? MAW_TAUNT_TIERS[hud.mawInfo.tauntTier].label
                      : hud.mawInfo.sunkenApexName
                        ? 'Sunken Apex'
                        : hud.mawInfo.isBossDepth
                          ? 'Boss Floor'
                          : `${getMawShardDepthMultiplier(hud.mawInfo.depth).toFixed(1)}×`}
                  </span>
                </div>
                {(hud.mawInfo.activeEventName ||
                  (hud.mawInfo.activeBargains && hud.mawInfo.activeBargains.length > 0) ||
                  (hud.mawInfo.activeCatalysts && hud.mawInfo.activeCatalysts.length > 0)) && (
                  <div className="flex items-center justify-between gap-1 text-[9px] font-mono-tabular leading-none text-[#94A3B8]">
                    <span className="truncate text-cyan-200/90">
                      {hud.mawInfo.activeEventName ??
                        (hud.mawInfo.activeCatalysts && hud.mawInfo.activeCatalysts.length > 0
                          ? `${hud.mawInfo.activeCatalysts.length} Catalyst${hud.mawInfo.activeCatalysts.length === 1 ? '' : 's'} Active`
                          : 'Abyssal Pacts')}
                    </span>
                    {hud.mawInfo.activeBargains && hud.mawInfo.activeBargains.length > 0 && (
                      <span className="shrink-0 text-amber-300/95">
                        {hud.mawInfo.activeBargains.length} Pact
                        {hud.mawInfo.activeBargains.length === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
            {hud.lightInfo && (
              <div className="flex items-center justify-between gap-1 text-[9.5px] font-mono-tabular leading-none mb-1 text-amber-200">
                <span>
                  +{hud.lightInfo.sealsThisRun.toLocaleString()} Seals
                  {(hud.lightInfo.catalystsThisRun ?? 0) > 0 && (
                    <span className="text-teal-300">
                      {' '}· +{hud.lightInfo.catalystsThisRun} Cat.
                    </span>
                  )}
                </span>
                <span className="text-[#FDE68A]">
                  {hud.lightInfo.solariusAspect
                    ? `Solarius ${hud.lightInfo.solariusAspect === 2 ? 'Apex' : 'I'}`
                    : `Crown ${hud.lightInfo.crownRoman} · ${hud.lightInfo.sealMult}×`}
                </span>
              </div>
            )}

            {/* Inline Energy Shield Bar (when Max Shield > 0) */}
            {hud.maxShield > 0 && (
              <div className="relative w-full h-3.5 rounded-xs bg-[#132133]/85 overflow-hidden mb-1">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hud.shieldRecharging
                      ? 'bg-gradient-to-r from-sky-500/90 to-cyan-300/90'
                      : 'bg-sky-500/85'
                  }`}
                  style={{ width: `${esPct}%` }}
                />
                <div className="absolute inset-0 px-1.5 flex items-center justify-between text-[9.5px] sm:text-[10px] font-mono-tabular font-semibold leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                  <span className="text-sky-100">
                    SHIELD{hud.shieldRecharging ? ' ↑' : ''}
                  </span>
                  <span className="text-[#F8FAFC]">
                    {hud.shield}/{hud.maxShield}
                  </span>
                </div>
              </div>
            )}

            {/* Inline Hull HP Bar */}
            <div className="relative w-full h-4 rounded-xs bg-[#261B26]/85 overflow-hidden mb-1">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hpPct <= 25
                    ? 'bg-rose-500/90'
                    : hpPct <= 55
                      ? 'bg-amber-400/90'
                      : 'bg-gradient-to-r from-rose-600/90 to-amber-500/90'
                }`}
                style={{ width: `${hpPct}%` }}
              />
              <div className="absolute inset-0 px-1.5 flex items-center justify-between text-[9.5px] sm:text-[10px] font-mono-tabular font-semibold leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                <span className="text-[#F8FAFC]">HULL</span>
                <span className={hullStateColor}>
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
            </div>

            {/* Micro Footer: Stage Name (or ARM / EVA when Extra Details is ON) + Cooldowns + Score */}
            <div className="flex items-center justify-between gap-1.5 text-[9.5px] font-mono-tabular leading-none">
              <div className="flex items-center gap-1.5 truncate text-[#9AA5B8]">
                {showExtraDetails && hud.armor > 0 && (
                  <span className="text-amber-300">A {hud.armorLightMitPct}%</span>
                )}
                {showExtraDetails && hud.evasion > 0 && (
                  <span className="text-emerald-300">E {hud.evadePct}%</span>
                )}
                {hud.hasAegisFuse && (
                  <span className={hud.aegisCooldownSec <= 0 ? 'text-sky-300' : 'text-[#64748B]'}>
                    {hud.aegisCooldownSec <= 0 ? 'AEG' : `A${Math.ceil(hud.aegisCooldownSec)}`}
                  </span>
                )}
                {hud.hasSilkScarf && (
                  <span className={hud.scarfCooldownSec <= 0 ? 'text-emerald-300' : 'text-[#64748B]'}>
                    {hud.scarfCooldownSec <= 0 ? 'SCF' : `S${Math.ceil(hud.scarfCooldownSec)}`}
                  </span>
                )}
                {hud.hasCoreMantle && (
                  <span className={hud.coreMantleCooldownSec <= 0 ? 'text-orange-300' : 'text-[#64748B]'}>
                    {hud.coreMantleCooldownSec <= 0 ? 'COR' : `C${Math.ceil(hud.coreMantleCooldownSec)}`}
                  </span>
                )}
                {hud.hasSolarAstrolabe && (
                  <span className={(hud.solarAstrolabeCooldownSec ?? 0) <= 0 ? 'text-amber-200' : 'text-[#64748B]'}>
                    {(hud.solarAstrolabeCooldownSec ?? 0) <= 0
                      ? 'AST'
                      : `AT${Math.ceil(hud.solarAstrolabeCooldownSec ?? 0)}`}
                  </span>
                )}
                {hud.hasCathedralRefractor && (
                  <span
                    className={
                      (hud.cathedralRefractorCooldownSec ?? 0) > 0
                        ? 'text-[#64748B]'
                        : hud.cathedralRefractorActive
                          ? 'text-amber-300 font-semibold'
                          : 'text-sky-300/75'
                    }
                  >
                    {(hud.cathedralRefractorCooldownSec ?? 0) > 0
                      ? `RF${Math.ceil(hud.cathedralRefractorCooldownSec ?? 0)}`
                      : 'REF'}
                  </span>
                )}
                {(!showExtraDetails || (hud.armor === 0 && hud.evasion === 0)) && (
                  <span className="truncate">{hud.stageLabel.split(' ').slice(1).join(' ')}</span>
                )}
              </div>
              <span className="text-[#F5B041] shrink-0">{hud.score.toLocaleString()}</span>
            </div>
          </div>

          {/* Desktop Top-Center: Boss/Miniboss Bar OR Bounty Strip OR Wave Modifier */}
          <div
            className={`hidden sm:flex flex-1 flex-col items-center max-w-[490px] min-w-0 transition-opacity duration-200 ${
              hud.hudDangerTopCenter ? 'opacity-40' : 'opacity-100'
            }`}
          >
            <HudEncounterStrip {...encounterStripProps} />
          </div>

          {/* Top-Right Interactive Actions (>= 44x44px hitboxes on mobile, compact on desktop) */}
          <div className="pointer-events-auto relative flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              data-tutorial-target="hud-hangar-btn"
              onClick={onOpenHangar}
              className={`relative min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md backdrop-blur-[2px] border text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                hangarHighlightAccent === 'sky'
                  ? 'bg-sky-950/90 border-sky-400 ring-2 ring-sky-400/80 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.55)]'
                  : hangarHighlightAccent === 'emerald'
                    ? 'bg-emerald-950/90 border-emerald-400 ring-2 ring-emerald-400/80 text-emerald-100 shadow-[0_0_16px_rgba(52,211,153,0.55)]'
                    : hangarHighlightAccent === 'cyan'
                      ? 'bg-cyan-950/90 border-cyan-400 ring-2 ring-cyan-400/80 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.5)]'
                      : 'bg-[#0E1420]/76 border-[#D4A048]/40 hover:border-[#D4A048] text-[#F4EFE6]'
              }`}
            >
              {hangarHighlightAccent && (
                <span
                  className={`pointer-events-none absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded text-[8.5px] font-mono-tabular font-bold uppercase tracking-wide shadow ${
                    hangarHighlightAccent === 'sky'
                      ? 'bg-sky-400 text-[#07131E]'
                      : hangarHighlightAccent === 'emerald'
                        ? 'bg-emerald-400 text-[#071318]'
                        : 'bg-cyan-400 text-[#07131E]'
                  }`}
                >
                  {hangarHighlightAccent === 'cyan' ? 'Opacity' : 'Click!'}
                </span>
              )}
              {sortieMode === 'locked_loadout' ? (
                <Lock className="w-3.5 h-3.5 text-[#D4A048]" />
              ) : (
                <Wrench className="w-3.5 h-3.5 text-[#D4A048]" />
              )}
              <span>
                {sortieMode === 'locked_loadout' ? 'Inspect' : 'Hangar'}
              </span>
              {!isTouchDevice && (
                <span className="hidden sm:inline text-[#9AA5B8]">(Tab)</span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex items-center justify-center w-11 h-11 sm:w-8 sm:h-8 rounded-md bg-[#0E1420]/76 backdrop-blur-[2px] border border-[#333A48] hover:border-[#D4A048] text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              aria-label="Pause game"
              className="flex items-center justify-center w-11 h-11 sm:w-8 sm:h-8 rounded-md bg-[#0E1420]/76 backdrop-blur-[2px] border border-[#333A48] hover:border-[#D4A048] text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Direct Boss Sandbox Quick-Control Strip (visible only in Sandbox mode) */}
        {hud.isSandboxRun && (
          <div className="pointer-events-auto mt-1.5 flex items-center justify-end gap-1 flex-wrap">
            <div className="inline-flex items-center gap-1 rounded-md bg-[#0B101B]/86 backdrop-blur-[2px] border border-sky-400/45 px-2 py-1 text-[10.5px] font-mono-tabular">
              <span className="text-sky-300 font-bold uppercase tracking-wide pr-1">
                SANDBOX
              </span>
              {onSandboxRestart && (
                <button
                  type="button"
                  onClick={onSandboxRestart}
                  className="min-h-[28px] px-2 rounded bg-[#162033] hover:bg-[#1E2C45] border border-sky-400/40 text-sky-100 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
              {onSandboxJumpPhase &&
                ([1, 2, 3] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onSandboxJumpPhase(p)}
                    className={`min-h-[28px] px-2 rounded border font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                      hud.boss?.phase === p
                        ? 'bg-sky-500/30 border-sky-300 text-sky-100'
                        : 'bg-[#121926] hover:bg-[#1C2639] border-[#2E3B52] text-[#CBD5E1]'
                    }`}
                  >
                    P{p}
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* Mobile Row 2: Full-width Boss/Miniboss Bar / Wave Modifier / Wave Banner */}
        {hasEncounterStrip && (
          <div className="sm:hidden mt-1.5 w-full flex flex-col items-center gap-1">
            <HudEncounterStrip {...encounterStripProps} />
          </div>
        )}
      </div>

      {/* BOTTOM BAR: Mobile stacks Toasts/RadioChatter above Ordnance; Desktop keeps side-by-side */}
      <div className="relative flex flex-col gap-1.5 md:flex-row md:items-end md:justify-between md:gap-2">
        {/* Desktop-only Bottom-Left Weapon Chain Strip (fades while danger is underneath it) */}
        <div
          className={`hidden md:block min-w-0 transition-opacity duration-200 ${
            hud.hudDangerBottomLeft ? 'opacity-35' : 'opacity-100'
          }`}
        >
          <HudOrdnanceStrip
            hud={hud}
            weapon={weapon}
            openSlots={openSlots}
            castPlan={castPlan}
            autoAimEnabled={autoAimEnabled}
            showExtraDetails={showExtraDetails}
          />
        </div>

        {/* Toasts + Radio Chatter (+ Desktop Drops) */}
        <div className="flex flex-col items-end gap-1.5 w-full md:w-auto md:ml-auto min-w-0 md:max-w-[412px]">
          {toasts.slice(-2).map((t) => {
            const meta = RARITY_META[t.rarity];
            return (
              <div
                key={t.id}
                className="max-w-full sm:max-w-[320px] bg-[#0B101B]/88 border border-[#D4A048]/35 rounded-md px-2 py-1 text-[10.5px] sm:text-[11px] flex items-center gap-1.5"
              >
                <span className={`font-semibold shrink-0 ${meta.textClass}`}>
                  {t.kind === 'weapon'
                    ? 'Weapon'
                    : t.kind === 'relic'
                      ? 'Relic'
                      : t.kind === 'cube'
                        ? 'Cube'
                        : t.kind === 'scrip'
                          ? 'Bazaar'
                          : t.kind === 'orb'
                            ? 'Forge Tool'
                            : t.kind === 'warrant'
                              ? 'Warrant'
                              : t.kind === 'shard'
                                ? 'Shards'
                                : t.kind === 'seal'
                                  ? 'Solar Seal'
                                  : t.kind === 'signet'
                                    ? 'Solar Signet'
                                    : t.kind === 'catalyst'
                                      ? 'Catalyst'
                                      : 'Module'}
                </span>
                {t.itemLevel !== undefined && (
                  <ItemLevelBadge level={t.itemLevel} size="xs" />
                )}
                {(t.kind === 'weapon' ||
                  t.kind === 'module' ||
                  t.kind === 'cube' ||
                  t.kind === 'relic') && (
                  <ItemRarityBadge
                    rarity={t.rarity}
                    size="2xs"
                    variant="short"
                  />
                )}
                <span aria-hidden="true" className="text-[#64748B]">·</span>
                <span className="text-[#F4EFE6] truncate">
                  {t.label}
                </span>
              </div>
            );
          })}

          {activeChatter && (
            <RadioChatterOverlay
              chatter={activeChatter}
              isTouchDevice={isTouchDevice}
              onDismiss={onDismissChatter}
            />
          )}

          {/* Desktop Drops Counter */}
          <div className="hidden md:flex items-center gap-2">
            <div
              className={`flex bg-[#0B101B]/72 backdrop-blur-[2px] border rounded-md px-2.5 py-1 text-[10px] font-mono-tabular text-[#CBD5E1] items-center gap-1.5 ${
                hud.bountyInfo ? 'border-rose-500/50' : 'border-[#333A48]/80'
              }`}
            >
              {hud.bountyInfo ? (
                <span className="text-rose-200">
                  Strongbox{' '}
                  <strong className="text-[#F4EFE6]">
                    {hud.bountyInfo.escrowItemCount + hud.bountyInfo.escrowOrbCount}
                  </strong>
                </span>
              ) : (
                <span>
                  Drops{' '}
                  <strong className="text-[#F4EFE6]">{hud.lootCollectedCount}</strong>
                </span>
              )}
              {hud.dropsOnField > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#64748B]">·</span>
                  <span className="text-amber-300 font-semibold">
                    {hud.dropsOnField} in sky
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Mobile-only Dedicated Bottom Row: Compact Weapon/Drops Strip */}
        <div className="md:hidden flex items-end justify-between gap-2 w-full">
          <div className="min-w-0 flex-1">
            <HudOrdnanceStrip
              hud={hud}
              weapon={weapon}
              openSlots={openSlots}
              castPlan={castPlan}
              autoAimEnabled={autoAimEnabled}
              showExtraDetails={showExtraDetails}
            />
          </div>
        </div>
      </div>

      {/* Post-Charybdis / Sunken Apex Final Maw Boss Decision Overlay */}
      {hud.mawInfo?.awaitingBossDecision && (() => {
        const mawInfo = hud.mawInfo;
        const offers = mawInfo.bargainOffers ?? [];
        const activeBargains = mawInfo.activeBargains ?? [];
        const activeMutations = mawInfo.activeMutations ?? [];
        const stackLookup = new Map<MawBargainId, number>();
        for (const id of activeBargains) {
          stackLookup.set(id, (stackLookup.get(id) ?? 0) + 1);
        }
        return (
          <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#04080F]/76 p-4">
            <div className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0A121D]/96 border-2 border-teal-400/65 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.88)] space-y-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-teal-300">
                  The Final Maw · Depth M-{mawInfo.depth} Cleared
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#FAF2E2]">
                  {mawInfo.sunkenApexName
                    ? `${mawInfo.sunkenApexName} Defeated`
                    : 'Leviathan-Cat Charybdis Defeated'}
                </h3>
                <p className="text-xs text-[#B6C7D8] leading-snug">
                  All Abyssal Shards and Boss Chase Spoils from this floor are banked permanently. Press deeper for steeper multipliers, or extract safely to spend Shards on Refits.
                </p>
              </div>

              {mawInfo.voidInversionJustBreached && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#1A160B] border border-[#F5C563]/70 text-xs text-[#FDE68A] flex items-start gap-2.5">
                  <Compass className="w-4 h-4 text-[#F5C563] shrink-0 mt-0.5" />
                  <div className="leading-snug">
                    <strong className="text-[#FFFBEB]">Void Inversion Breached + Starter Solar Signet Granted!</strong>{' '}
                    <strong className="text-teal-200">The Eternal Light</strong> is now open on the Campaign Chart, and your first <strong className="text-[#FFFBEB]">Solar Signet</strong> key is ready for L-10 Apex Solarius.
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 py-2.5 border-y border-[#1F3044] font-mono-tabular text-xs">
                <div>
                  <div className="text-[10px] uppercase tracking-wide text-[#8DA2B8]">
                    Shards Banked (Run)
                  </div>
                  <div className="text-base font-bold text-teal-200">
                    +{mawInfo.shardsThisRun.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wide text-[#8DA2B8]">
                    Next Descent Floor
                  </div>
                  <div className="text-base font-bold text-[#F5C563]">
                    M-{mawInfo.depth + 1} (Lv {mawInfo.areaLevel + 1})
                  </div>
                </div>
              </div>

              {offers.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono-tabular font-bold uppercase tracking-wide text-amber-300">
                      Abyssal Bargains · Optional Run Pact
                    </span>
                    <span className="text-[10px] text-[#94A3B8]">
                      {selectedBargain ? 'Click again to decline' : 'Pick 1 or descend clean'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {offers.map((id) => {
                      const spec = MAW_BARGAIN_SPECS[id];
                      const currentStacks = stackLookup.get(id) ?? 0;
                      const isSelected = selectedBargain === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            setSelectedBargain((prev) => (prev === id ? null : id))
                          }
                          className={`w-full text-left rounded-xl border px-3 py-2.5 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#122633] border-amber-300 ring-1 ring-amber-300/70'
                              : 'bg-[#0D1826]/90 border-[#22354C] hover:border-teal-400/60 hover:bg-[#102030]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className="font-display font-bold"
                              style={{ color: spec.accentHex }}
                            >
                              {spec.name}
                            </span>
                            <span className="font-mono-tabular text-[10px] text-[#CBD5E1]">
                              Stack {currentStacks}/{spec.maxStacks}
                              {isSelected ? ' → +1' : ''}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-rose-200/90 leading-snug">
                            Risk: {spec.downside}
                          </div>
                          <div className="mt-0.5 text-[11px] text-teal-200/95 leading-snug">
                            Boon: {spec.upside}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {(activeBargains.length > 0 || activeMutations.length > 0) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-mono-tabular text-[#9AA5B8]">
                  {stackLookup.size > 0 && (
                    <span>
                      Active Pacts:{' '}
                      <span className="text-amber-200">
                        {Array.from(stackLookup.entries())
                          .map(([id, stacks]) => `${MAW_BARGAIN_SPECS[id].name} ×${stacks}`)
                          .join(', ')}
                      </span>
                    </span>
                  )}
                  {activeMutations.length > 0 && (
                    <span>
                      Maw Mutations:{' '}
                      <span className="text-teal-200">
                        {activeMutations.map((m) => MAW_MUTATION_SPECS[m].name).join(' · ')}
                      </span>
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                {onExtractFromMaw && (
                  <button
                    type="button"
                    onClick={onExtractFromMaw}
                    className="wh-btn-steel min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4 text-teal-300" />
                    <span>Extract to Maw Console</span>
                  </button>
                )}
                {onContinueMawDeeper && (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = selectedBargain ?? undefined;
                      setSelectedBargain(null);
                      onContinueMawDeeper(chosen);
                    }}
                    className="wh-btn-brass min-h-[42px] px-5 py-2 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <ArrowDownCircle className="w-4 h-4 text-[#231405]" />
                    <span>
                      {selectedBargain
                        ? `Seal Pact & Descend to M-${mawInfo.depth + 1}`
                        : `Descend to M-${mawInfo.depth + 1}`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Combat-Paused Armor & Armor Break Briefing Modal */}
      <SpotlightTutorialOverlay
        active={isPlaying && showArmorTutorial && Boolean(onDismissArmorTutorial)}
        stepLabel="Combat Briefing · Enemy Armor"
        title="Armor Shells & Armor Break"
        body="Armored hostiles carry a silver Armor Shell bar above their Hull HP. While intact, Armor reduces incoming damage."
        detailNote="Shattering a foe's Armor triggers ARMOR BREAK, leaving them vulnerable to bonus damage from all sources for a short burst window. Piercing Tip (PRC) and high-pierce weapons shred Armor fastest!"
        ctaLabel="Got It · Resume"
        onCta={() => onDismissArmorTutorial?.()}
        onSkip={() => onDismissArmorTutorial?.()}
        accent="brass"
        zIndexClass="z-40"
      />

      {/* Combat-Paused Spotlight when a tutorial highlights the HUD Hangar button */}
      <SpotlightTutorialOverlay
        active={isPlaying && !showArmorTutorial && hangarHighlightAccent !== null}
        targetSelector='[data-tutorial-target="hud-hangar-btn"]'
        stepLabel={
          hangarHighlightAccent === 'sky'
            ? 'Ordnance Briefing · Paused'
            : hangarHighlightAccent === 'emerald'
              ? 'Defense Bulkhead · Paused'
              : 'Visual Clarity · Paused'
        }
        title={
          hangarHighlightAccent === 'sky'
            ? 'Open the Hangar to Swap In On Hit'
            : hangarHighlightAccent === 'emerald'
              ? 'Open the Hangar to Bolt Energy Shield'
              : 'Adjust Friendly Bullet Opacity'
        }
        body={
          hangarHighlightAccent === 'sky'
            ? isTouchDevice
              ? 'On Hit trigger collected! Tap the highlighted Hangar button to replace On Kill and chain Rivet Bolt → On Hit → Arc Spark.'
              : 'On Hit trigger collected! Click the highlighted Hangar button (or press Tab) to replace On Kill and chain Rivet Bolt → On Hit → Arc Spark.'
            : hangarHighlightAccent === 'emerald'
              ? isTouchDevice
                ? 'Energy Shield cube collected! Tap the highlighted Hangar button to open the Defense Bay and bolt your Shield Coil into the airframe.'
                : 'Energy Shield cube collected! Click the highlighted Hangar button (or press Tab) to open the Defense Bay and bolt your Shield Coil into the airframe.'
              : 'Lots of friendly shots in the sky! Open the highlighted Hangar button to lower friendly Bullet Opacity so enemy fire stays crisp.'
        }
        onSkip={() => {
          if (hangarHighlightAccent === 'sky') {
            onSkipTutorial?.();
          } else if (hangarHighlightAccent === 'emerald') {
            onSkipDefenseTutorial?.();
          } else if (hangarHighlightAccent === 'cyan') {
            onDismissBulletVisibilityTip?.();
          }
        }}
        accent={hangarHighlightAccent === 'emerald' ? 'emerald' : 'sky'}
        interactiveTarget={true}
        zIndexClass="z-40"
      />
    </div>
  );
}
