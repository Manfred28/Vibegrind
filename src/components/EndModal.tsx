import { SchematicRewardNote } from './hangar/SchematicChip';
import { StrongboxExtrasNote, WritStampNote } from './WritStampNote';
import {
  ArrowRight,
  Compass,
  Crown,
  KeyRound,
  Layers,
  Map,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import pilotPortraitUrl from '../assets/images/barnaby_pilot_portrait_v2_1797019761337.jpg';
import { useSettings } from '../contexts/SettingsContext';
import { StageConfig } from '../game/campaign';
import {
  DefeatLoadoutContext,
  formatDamageSourceName,
  getDefeatNextStep,
  getTopDamageSources,
} from '../game/defeatDiagnostics';
import { getEternalLightCrownMeta } from '../game/eternalLight';
import { MAW_CATALYST_SPECS, MAW_UPGRADE_SPECS } from '../game/mawUpgrades';
import { FACTIONS, getFactionForVariant } from '../game/factions';
import { getSortieFlightLogStamp } from '../game/radioChatter';
import { RunStats } from '../game/types';
import { AbyssalShardIcon } from './AbyssalShardIcon';
import { HANGAR_ASSETS } from './hangar/hangarAssets';
import { ITEM_ICON_META, ItemTypeIcon } from './ItemTypeIcon';
import { SpeakerPortrait } from './RadioChatterOverlay';
import { SolarSealIcon } from './SolarSealIcon';
import { VisualClarityControls } from './VisualClarityControls';

if (typeof window !== 'undefined') {
  const preloadedPortrait = new Image();
  preloadedPortrait.src = pilotPortraitUrl;
}

interface EndModalProps {
  mode?: 'paused' | 'defeat' | 'maw_debrief' | 'light_debrief';
  stage: StageConfig;
  stats: RunStats;
  onResume: () => void;
  onReturnMap: () => void;
  onReturnTitle: () => void;
  onOpenMawConsole?: () => void;
  solarSignets?: number;
  onLaunchNextLightStage?: () => void;
  nextLightStageLabel?: string;
  onRetryLightStage?: () => void;
  onRetryStage?: () => void;
  onOpenHangarFromDebrief?: () => void;
  showBulletVisibilityTip?: boolean;
  onDismissBulletVisibilityTip?: () => void;
  isBountyRun?: boolean;
  bountyRetriesAfterRetreat?: number;
  isSandboxRun?: boolean;
  onSandboxJumpPhase?: (phase: 1 | 2 | 3) => void;
  onSandboxRestart?: () => void;
  defeatLoadout?: DefeatLoadoutContext;
}

export function EndModal({
  mode = 'paused',
  stage,
  stats,
  onResume,
  onReturnMap,
  onReturnTitle,
  onOpenMawConsole,
  solarSignets = 0,
  onLaunchNextLightStage,
  nextLightStageLabel,
  onRetryLightStage,
  onRetryStage,
  onOpenHangarFromDebrief,
  showBulletVisibilityTip = false,
  onDismissBulletVisibilityTip,
  isBountyRun = false,
  bountyRetriesAfterRetreat = 0,
  isSandboxRun = false,
  onSandboxJumpPhase,
  onSandboxRestart,
  defeatLoadout,
}: EndModalProps) {
  const {
    saved,
    visualSettings,
    toggleProjectileOutlines: onToggleProjectileOutlines,
    changePlayerOpacity: onChangePlayerOpacity,
    toggleAutoAim: onToggleAutoAim,
    toggleMusicMute: onToggleMusicMute,
    toggleRadioChatter: onToggleRadioChatter,
    toggleExtraDetails: onToggleExtraDetails,
  } = useSettings();
  const { autoAimEnabled, musicMuted, radioChatterEnabled, showExtraDetails } = saved;
  const [clipboardBgFailed, setClipboardBgFailed] = useState(false);
  const damageDealt = stats.damageDealt ?? 0;
  const hullTaken = stats.damageTakenHull ?? 0;
  const shieldTaken = stats.damageTakenShield ?? 0;
  const totalTaken = hullTaken + shieldTaken;
  const hitsTaken = stats.hitsTaken ?? 0;
  const durationSec = stats.durationSec ?? 0;

  if (mode === 'defeat') {
    const bountyOutcome = stats.bountyOutcome;
    const mins = Math.floor(durationSec / 60);
    const secs = Math.floor(durationSec % 60);
    const timeLabel = `${mins}:${secs.toString().padStart(2, '0')}`;
    const bountyFactionId = bountyOutcome
      ? bountyOutcome.factionId ?? getFactionForVariant(bountyOutcome.variant)
      : undefined;
    const flightStamp = getSortieFlightLogStamp({
      outcome: 'defeat',
      isBossStage: stage.isBossStage,
      bountyFactionId,
      bountyMarkName: bountyOutcome?.markName,
    });

    const topDamageSources = getTopDamageSources(stats.damageTakenBySource, 2);
    const downedByName = stats.killedBySource
      ? formatDamageSourceName(stats.killedBySource)
      : topDamageSources[0]?.name ?? null;
    const defeatNextStep = getDefeatNextStep(stage, stats, defeatLoadout);

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#05060C]/88 backdrop-blur-xs p-4 select-none"
        role="dialog"
        aria-modal="true"
        aria-label="Sortie Defeat Summary"
      >
        <div className="w-full max-w-[540px] max-h-[92vh] overflow-y-auto rounded-2xl bg-gradient-to-b from-[#171118] via-[#12101A] to-[#0B0D16] border-2 border-rose-500/55 p-6 shadow-[0_24px_72px_rgba(0,0,0,0.92)] space-y-4">
          {/* Header with Barnaby alert portrait */}
          <div className="flex items-start gap-4">
            <SpeakerPortrait
              speakerId="barnaby"
              mood="alert"
              speaking={false}
              sizeClass="w-14 h-14 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>{bountyOutcome ? 'Bounty Contract Failed' : 'Biplane Downed'}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF2E2] leading-tight mt-0.5">
                {stage.code} · {stage.name}
              </h2>
              <p className="mt-1 text-xs text-[#C7B9A5] leading-relaxed">
                {flightStamp}
              </p>
            </div>
          </div>

          {/* Cause of Defeat & Top Damage Sources */}
          {(downedByName || topDamageSources.length > 0) && (
            <div className="rounded-xl bg-[#1A0F16]/90 border border-rose-500/40 px-3.5 py-3 space-y-1.5">
              {downedByName && (
                <div className="text-sm font-semibold text-[#FAF2E2]">
                  <span className="text-rose-300">Downed by:</span> {downedByName}
                </div>
              )}
              {topDamageSources.length > 0 && (
                <div className="text-xs text-[#D6C8B8] leading-snug">
                  <span className="text-[#A89784]">Top damage: </span>
                  {topDamageSources.map((src, idx) => (
                    <span key={src.name}>
                      {idx > 0 ? ' · ' : ''}
                      <span className="text-[#FAF2E2] font-medium">{src.name}</span>{' '}
                      <span className="font-mono-tabular text-rose-200/90">({src.pct}%)</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Clear Loadout Next Step (shown only when a clear gap is detected) */}
          {defeatNextStep && (
            <div className="rounded-xl bg-[#1A150B]/95 border border-[#EAB308]/50 px-3.5 py-2.5 text-xs text-[#FDE68A] leading-relaxed">
              <strong className="text-[#FFFBEB]">Next step:</strong> {defeatNextStep}
            </div>
          )}

          {bountyFactionId && bountyOutcome?.issuerLine && (
            <div className="flex items-start gap-3 rounded-xl bg-[#140E12]/90 border border-[#4A2A33]/70 px-3 py-2.5">
              <SpeakerPortrait
                speakerId={FACTIONS[bountyFactionId].speakerId}
                mood="neutral"
                sizeClass="w-10 h-10 shrink-0"
              />
              <div className="min-w-0 text-xs leading-relaxed">
                <div
                  className="text-[11px] uppercase tracking-wider font-bold"
                  style={{ color: FACTIONS[bountyFactionId].accentHex }}
                >
                  {FACTIONS[bountyFactionId].issuerName}
                </div>
                <p className="text-[#F1E7D6]">&ldquo;{bountyOutcome.issuerLine}&rdquo;</p>
              </div>
            </div>
          )}

          {/* Flight Telemetry Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-[#0D101B]/90 border border-[#2B3347] px-3 py-2.5">
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Wave Reached
              </div>
              <div className="mt-0.5 font-mono-tabular text-lg font-bold text-[#FAF2E2]">
                {stats.waveReached}
                <span className="text-xs font-normal text-[#94A3B8]">
                  /{stage.totalWaves}
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-[#0D101B]/90 border border-[#2B3347] px-3 py-2.5">
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Flight Time
              </div>
              <div className="mt-0.5 font-mono-tabular text-lg font-bold text-[#FAF2E2]">
                {timeLabel}
              </div>
            </div>
            <div className="rounded-xl bg-[#0D101B]/90 border border-[#2B3347] px-3 py-2.5">
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Hostiles
              </div>
              <div className="mt-0.5 font-mono-tabular text-lg font-bold text-[#FAF2E2]">
                {stats.kills.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl bg-[#0D101B]/90 border border-[#2B3347] px-3 py-2.5">
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Damage Dealt
              </div>
              <div className="mt-0.5 font-mono-tabular text-lg font-bold text-[#FDE047]">
                {damageDealt >= 10000
                  ? `${(damageDealt / 1000).toFixed(1)}k`
                  : damageDealt.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Salvage / Bounty Status Note */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
              bountyOutcome
                ? 'bg-[#211019]/90 border-rose-500/45 text-rose-100'
                : 'bg-[#101824]/90 border-[#36445D]/70 text-[#DCE4F0]'
            }`}
          >
            {bountyOutcome ? (
              bountyOutcome.caseFileStep ? (
                <span>
                  The strongbox was forfeited, but this <strong className="text-[#FDE047]">Case File</strong> step stays on
                  your board. Story steps never expire: refit in the Hangar and serve it again.
                </span>
              ) : bountyOutcome.contractPreserved ? (
                <span>
                  Bounty escrow loot was forfeited, but the contract stays active with{' '}
                  <strong className="text-[#FDE047]">
                    {bountyOutcome.attemptsRemaining ?? 1} retry remaining
                  </strong>
                  . Adjust your Hangar loadout before launching again.
                </span>
              ) : (
                <span>
                  Bounty escrow loot was forfeited and the contract has expired. Check the Hangar or return to the chart to continue.
                </span>
              )
            ) : (
              <span>All loot and Scrip kept.</span>
            )}
            {bountyOutcome && (bountyOutcome.strongboxShards || bountyOutcome.strongboxSeals) ? (
              <span className="block mt-1.5">
                <StrongboxExtrasNote outcome={bountyOutcome} />
              </span>
            ) : null}
            {bountyOutcome?.schematicReward && (
              <span className="block mt-1.5">
                <SchematicRewardNote outcome={bountyOutcome} />
              </span>
            )}
            {bountyOutcome?.indemnityItems && bountyOutcome.indemnityItems.length > 0 && (
              <span className="block mt-1.5 text-sky-200">
                Underwriters Indemnity: {bountyOutcome.indemnityItems.length} strongbox item
                {bountyOutcome.indemnityItems.length === 1 ? '' : 's'} returned to your Hangar (
                {bountyOutcome.indemnityItems.map((d) => d.label).join(', ')}).
              </span>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            {onRetryStage && (
              <button
                type="button"
                onClick={onRetryStage}
                className="wh-btn-brass flex-1 min-h-[46px] px-5 py-2.5 rounded-xl font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 text-[#231405] shrink-0" />
                <span>Retry {stage.code}</span>
              </button>
            )}
            {onOpenHangarFromDebrief && (
              <button
                type="button"
                onClick={onOpenHangarFromDebrief}
                className="wh-btn-steel flex-1 min-h-[46px] px-4 py-2.5 rounded-xl font-display font-bold text-sm text-[#FAF2E2] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Wrench className="w-4 h-4 text-[#F5C563] shrink-0" />
                <span>Hangar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onReturnMap}
              className="wh-btn-steel flex-1 min-h-[46px] px-4 py-2.5 rounded-xl font-display font-bold text-sm text-[#E2E8F0] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Map className="w-4 h-4 text-[#CBD5E1] shrink-0" />
              <span>Chart</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'maw_debrief' && stats.mawOutcome) {
    const maw = stats.mawOutcome;
    const isExtracted = maw.extracted;
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#04070D]/86 p-4"
        role="dialog"
        aria-modal="true"
        aria-label="The Final Maw Descent Debrief"
      >
        <div className="w-full max-w-[560px] max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0A111B] border-2 border-teal-400/55 p-6 shadow-2xl shadow-black/85 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <SpeakerPortrait
                speakerId="barnaby"
                mood={isExtracted ? 'proud' : 'alert'}
                speaking={isExtracted}
                sizeClass="w-12 h-12"
              />
              <div>
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-teal-300 inline-flex items-center gap-1.5">
                  <AbyssalShardIcon className="w-3.5 h-3.5" />
                  <span>The Final Maw · Descent Debrief</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#FAF2E2] leading-tight">
                  {isExtracted ? 'Extracted Safely' : 'Downed in the Abyss'}
                </h2>
              </div>
            </div>
            {maw.newBestDepth && (
              <span className="font-mono-tabular text-[11px] font-bold uppercase text-[#FDE047] inline-flex items-center gap-1 shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
                <span>New Record</span>
              </span>
            )}
          </div>

          <div className="px-3 py-1.5 rounded-lg bg-[#070D16] border border-teal-400/25 text-xs text-teal-200/90 leading-snug">
            {getSortieFlightLogStamp({
              outcome: isExtracted ? 'victory' : 'defeat',
              isMaw: true,
              mawDepth:
                maw.deepestDepthCleared > 0
                  ? maw.deepestDepthCleared
                  : maw.startDepth,
            })}
          </div>

          {maw.voidInversionBreachedThisRun && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#1A160B] border border-[#F5C563]/75 text-xs text-[#FDE68A] flex items-start gap-2.5">
              <Compass className="w-4 h-4 text-[#F5C563] shrink-0 mt-0.5" />
              <div className="leading-snug">
                <strong className="text-[#FFFBEB]">Void Inversion Breached (Depth M-10) + 1× Starter Solar Signet!</strong>{' '}
                The Eternal Light Spire is now open — stages L-1 through L-9 are free, and your starter Solar Signet unlocks your first assault on L-10 Apex Solarius.
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 py-3.5 border-y border-[#1E2E42]">
            <div>
              <div className="text-[11px] text-[#8DA2B8]">Floors Cleared</div>
              <div className="text-base font-mono-tabular font-bold text-[#FAF2E2]">
                {maw.deepestDepthCleared > 0
                  ? `M-${maw.startDepth} → M-${maw.deepestDepthCleared}`
                  : `Fell on M-${maw.startDepth}`}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8DA2B8]">Shards Banked</div>
              <div className="text-base font-mono-tabular font-bold text-teal-300">
                +{maw.shardsEarned.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8DA2B8]">Solar Signets</div>
              <div className="text-base font-mono-tabular font-bold text-[#FDE047] inline-flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>+{maw.signetsEarned ?? 0}</span>
              </div>
              {maw.bossesDefeated > 0 && (
                <div className="text-[11px] text-[#9BB0C4]">
                  <span className="font-mono-tabular">{maw.bossesDefeated}</span> Boss{maw.bossesDefeated === 1 ? '' : 'es'} Slain
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs text-[#B6C7D8]">
            <div>
              <span className="text-[#7D90A6]">Flight Time: </span>
              <strong className="font-mono-tabular">{durationSec.toFixed(1)}s</strong>
            </div>
            <div>
              <span className="text-[#7D90A6]">Hostiles: </span>
              <strong className="font-mono-tabular">{stats.kills.toLocaleString()}</strong>
            </div>
            <div>
              <span className="text-[#7D90A6]">Dmg Dealt: </span>
              <strong className="font-mono-tabular text-[#F5B041]">{damageDealt.toLocaleString()}</strong>
            </div>
          </div>

          {maw.activeCatalysts && maw.activeCatalysts.length > 0 && (
            <div className="rounded-xl bg-[#0D1924] border border-amber-400/35 px-3.5 py-2 text-xs text-[#E7DEC9]">
              <span className="text-[#8DA2B8]">Run Catalysts Burned: </span>
              <span className="text-[#FDE68A] font-semibold">
                {maw.activeCatalysts.map((id) => MAW_CATALYST_SPECS[id].name).join(' · ')}
              </span>
            </div>
          )}

          <WritStampNote stamp={stats.writStamp} />

          {maw.bossChaseDrops.length > 0 && (
            <div className="rounded-xl bg-[#0F1B26] border border-teal-400/40 px-3.5 py-2.5 space-y-1">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-teal-300">
                Boss Chase Spoils Secured (<span className="font-mono-tabular">{maw.bossChaseDrops.length}</span>)
              </div>
              <div className="text-xs text-[#FAF2E2] space-y-0.5">
                {maw.bossChaseDrops.map((drop, idx) => (
                  <div key={`${drop.label}-${idx}`} className="font-semibold">
                    · {drop.label} (iLv {drop.itemLevel})
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onReturnMap}
              className="wh-btn-steel min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Map className="w-4 h-4" />
              <span>Return to Chart</span>
            </button>
            {onOpenMawConsole && (
              <button
                type="button"
                onClick={onOpenMawConsole}
                className="wh-btn-brass min-h-[42px] px-5 py-2 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Layers className="w-4 h-4 text-[#231405]" />
                <span>Open Final Maw Console</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'light_debrief' && stats.lightOutcome) {
    const light = stats.lightOutcome;
    const unlockedCrownMeta = light.nextCrownUnlocked
      ? getEternalLightCrownMeta(light.nextCrownUnlocked)
      : null;

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#060509]/86 p-4"
        role="dialog"
        aria-modal="true"
        aria-label="The Eternal Light Sortie Debrief"
      >
        <div className="w-full max-w-[580px] max-h-[90vh] overflow-y-auto rounded-2xl bg-gradient-to-b from-[#1B150E] via-[#13100C] to-[#0C0F18] border-2 border-[#F5C563]/65 p-6 shadow-2xl shadow-black/85 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <SpeakerPortrait
                speakerId="barnaby"
                mood={light.cleared ? 'proud' : 'alert'}
                speaking={light.cleared}
                sizeClass="w-12 h-12"
              />
              <div>
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#F5C563] inline-flex items-center gap-1.5">
                  <SolarSealIcon className="w-3.5 h-3.5" />
                  <span>
                    The Eternal Light · Crown {light.crownRoman} · L-{light.stageNum} (Lv {light.areaLevel})
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#FAF2E2] leading-tight">
                  {light.cleared
                    ? light.isSolarius
                      ? 'Arch-Seraph Solarius Defeated'
                      : 'Radiant Spire Tier Cleared'
                    : 'Driven Back from the Spire'}
                </h2>
              </div>
            </div>
            {light.firstClearBonusSeals > 0 && light.cleared && (
              <span className="font-mono-tabular text-[11px] font-bold uppercase text-[#FDE68A] inline-flex items-center gap-1 shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
                <span>1st Clear</span>
              </span>
            )}
          </div>

          <div className="px-3 py-1.5 rounded-lg bg-[#14100A] border border-[#F5C563]/25 text-xs text-[#E9D7B5] leading-snug">
            {getSortieFlightLogStamp({
              outcome: light.cleared ? 'victory' : 'defeat',
              isEternalLight: true,
              lightCrown: light.crown,
            })}
          </div>

          {unlockedCrownMeta && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#221A0B] border border-[#FDE047]/70 text-xs text-[#FEF3C7] flex items-start gap-2.5">
              <Crown className="w-4 h-4 text-[#FDE047] shrink-0 mt-0.5" />
              <div className="leading-snug">
                <strong className="text-[#FFFBEB]">
                  Solar Crown {unlockedCrownMeta.roman} Unlocked — {unlockedCrownMeta.title}!
                </strong>{' '}
                Area Lv <span className="font-mono-tabular">{unlockedCrownMeta.minLevel}–{unlockedCrownMeta.maxLevel}</span> ·{' '}
                <span className="font-mono-tabular font-semibold text-[#FDE047]">
                  {unlockedCrownMeta.sealMult}× Solar Seals
                </span>{' '}
                and boosted Keystone Relic &amp; Sky Warden drops.
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 py-3.5 border-y border-[#3B2E1B]">
            <div>
              <div className="text-[11px] text-[#B8A586]">Solar Seals Banked</div>
              <div className="text-base font-mono-tabular font-bold text-[#FDE047] inline-flex items-center gap-1">
                <SolarSealIcon className="w-4 h-4 shrink-0" />
                <span>+{light.sealsEarned.toLocaleString()}</span>
              </div>
              {light.firstClearBonusSeals > 0 && (
                <div className="text-[11px] text-amber-200/85">
                  incl. <span className="font-mono-tabular">+{light.firstClearBonusSeals.toLocaleString()}</span> 1st clear
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] text-[#B8A586]">Ascent Tier</div>
              <div className="text-base font-bold text-[#FAF2E2]">
                <span className="font-mono-tabular">L-{light.stageNum}</span> · Crown {light.crownRoman}
              </div>
              <div className="text-[11px] text-[#A8977D]">
                Wave <span className="font-mono-tabular">{stats.waveReached}/{stage.totalWaves}</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#B8A586]">Damage Dealt</div>
              <div className="text-base font-mono-tabular font-bold text-[#F5B041]">
                {damageDealt.toLocaleString()}
              </div>
              <div className="text-[11px] text-rose-300/90">
                <span className="font-mono-tabular">{totalTaken.toLocaleString()}</span> taken · <span className="font-mono-tabular">{hitsTaken}</span> hit{hitsTaken === 1 ? '' : 's'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs text-[#CFC2AC]">
            <div>
              <span className="text-[#8E7F69]">Flight Time: </span>
              <strong className="font-mono-tabular">{durationSec.toFixed(1)}s</strong>
            </div>
            <div>
              <span className="text-[#8E7F69]">Hostiles: </span>
              <strong className="font-mono-tabular">{stats.kills.toLocaleString()}</strong>
            </div>
            <div>
              <span className="text-[#8E7F69]">Loot Scooped: </span>
              <strong className="font-mono-tabular">{stats.lootCollected}</strong>
            </div>
          </div>

          <WritStampNote stamp={stats.writStamp} />

          {light.newlyUnlockedMawIds && light.newlyUnlockedMawIds.length > 0 && (
            <div className="rounded-xl bg-[#0C1D24] border border-teal-400/70 px-3.5 py-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular uppercase tracking-wider text-teal-200 font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <AbyssalShardIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>New Final Maw Altar Unlocks ({light.newlyUnlockedMawIds.length})</span>
                </span>
                <span className="text-[#FDE047]">Crown {light.crownRoman}</span>
              </div>
              <div className="text-xs text-[#E8F4F2] space-y-1">
                {light.newlyUnlockedMawIds.map((id) => {
                  const spec = MAW_UPGRADE_SPECS[id];
                  return (
                    <div key={id} className="leading-snug">
                      <strong className="text-[#FAF2E2]">{spec.name}</strong>{' '}
                      <span className="text-[#9BB0C4]">· {spec.shortTag}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {light.catalystsEarned && light.catalystsEarned.length > 0 && (
            <div className="rounded-xl bg-[#101C24] border border-teal-400/40 px-3.5 py-2.5 space-y-1">
              <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-teal-300">
                Maw Catalysts Secured ({light.catalystsEarned.length})
              </div>
              <div className="text-xs text-[#FAF2E2] space-y-0.5">
                {light.catalystsEarned.map((catId, idx) => {
                  const spec = MAW_CATALYST_SPECS[catId];
                  return (
                    <div key={`${catId}-${idx}`} className="font-semibold">
                      · {spec.name}{' '}
                      <span className="font-normal text-[#9BB0C4]">({spec.summary})</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {light.relicDrops.length > 0 && (
            <div className="rounded-xl bg-[#1D160B] border border-[#F5C563]/45 px-3.5 py-2.5 space-y-1">
              <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#FDE047]">
                Keystone Relics Secured ({light.relicDrops.length})
              </div>
              <div className="text-xs text-[#FAF2E2] space-y-0.5">
                {light.relicDrops.map((drop, idx) => (
                  <div key={`${drop.label}-${idx}`} className="font-semibold">
                    · {drop.label} (iLv {drop.itemLevel})
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            {onOpenHangarFromDebrief && (
              <button
                type="button"
                onClick={onOpenHangarFromDebrief}
                className="wh-btn-steel min-h-[42px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Wrench className="w-4 h-4 text-[#F5C563]" />
                <span>Hangar &amp; Forge</span>
              </button>
            )}
            {onOpenMawConsole &&
              ((light.newlyUnlockedMawIds && light.newlyUnlockedMawIds.length > 0) ||
                (light.isApexSolarius && solarSignets < 1)) && (
                <button
                  type="button"
                  onClick={onOpenMawConsole}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0D2730] hover:bg-[#133845] border border-teal-400/80 text-xs sm:text-sm font-bold text-teal-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <AbyssalShardIcon className="w-4 h-4 shrink-0" />
                  <span>
                    {light.newlyUnlockedMawIds && light.newlyUnlockedMawIds.length > 0
                      ? 'Open Final Maw Altar'
                      : 'Farm Signets in Final Maw'}
                  </span>
                </button>
              )}
            <button
              type="button"
              onClick={onReturnMap}
              className="wh-btn-steel min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Map className="w-4 h-4" />
              <span>Return to Spire</span>
            </button>
            {light.cleared && onLaunchNextLightStage ? (
              <button
                type="button"
                onClick={onLaunchNextLightStage}
                className="wh-btn-brass min-h-[42px] px-5 py-2 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{nextLightStageLabel ?? 'Next Spire Stage'}</span>
                <ArrowRight className="w-4 h-4 text-[#231405]" />
              </button>
            ) : (
              onRetryLightStage && (
                <button
                  type="button"
                  onClick={onRetryLightStage}
                  className="wh-btn-brass min-h-[42px] px-5 py-2 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4 text-[#231405]" />
                  <span>Retry L-{light.stageNum}</span>
                </button>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070B14]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Flight Paused"
    >
      <div className="relative w-full max-w-[560px] max-h-[90vh] rounded-2xl bg-[#130F0C] border-2 border-[#B6853D]/60 shadow-[0_24px_60px_rgba(0,0,0,0.86)] overflow-hidden flex flex-col">
        {/* Vintage painted cockpit clipboard texture under high-contrast dark scrim */}
        {!clipboardBgFailed && (
          <img
            src={HANGAR_ASSETS.cockpitClipboard}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setClipboardBgFailed(true)}
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-28"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#16110D]/86 via-[#121013]/88 to-[#0B0E16]/94"
        />
        <div className="relative z-10 overflow-y-auto p-6">
        <div className="flex items-center gap-4 mb-5">
          <SpeakerPortrait
            speakerId="barnaby"
            mood="neutral"
            sizeClass="w-12 h-12"
          />
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F4EFE6]">
              Flight Paused
            </h2>
            <p className="text-xs text-[#9AA5B8] mt-0.5 leading-snug">
              {stage.isEndlessDark ? 'Depth' : 'Stage'} {stage.code} · {stage.name}
            </p>
          </div>
        </div>

        {/* Clean Tabular Flight Status */}
        <div className="grid grid-cols-3 gap-3 py-3.5 border-y border-[#262E3E] mb-4">
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Wave &amp; Time</div>
            <div className="text-sm font-mono-tabular font-semibold text-[#F4EFE6]">
              {stats.waveReached}/{stage.totalWaves} · {durationSec.toFixed(1)}s
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Damage Dealt</div>
            <div className="text-sm font-mono-tabular font-semibold text-[#F5B041]">
              {damageDealt.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Damage Taken</div>
            <div className="text-sm font-mono-tabular font-semibold text-rose-300">
              {totalTaken.toLocaleString()}
            </div>
            {showExtraDetails && (
              <div className="text-[11px] font-mono-tabular text-[#94A3B8]">
                {hullTaken}H · {shieldTaken} Shield · {hitsTaken} hit{hitsTaken === 1 ? '' : 's'}
              </div>
            )}
          </div>
        </div>

        {/* Stage Bonus Hint */}
        <div className="mb-4 px-3 py-2 rounded-lg bg-[#0F141F] border border-[#242E42] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#CBD5E1] inline-flex items-center gap-1.5">
            <ItemTypeIcon type={stage.dropBias} className="w-3.5 h-3.5" />
            <span className={ITEM_ICON_META[stage.dropBias].colorClass}>
              {stage.dropBiasLabel}
            </span>
          </span>
          <span className="text-[#9AA5B8]">{stage.dropBiasDetail}</span>
        </div>

        {/* Combat Controls & Visual Clarity Settings during Pause */}
        <div className="pb-5 mb-5 border-b border-[#262E3E] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F4EFE6]">
                Predictive Auto-Aim (Q)
              </div>
              <div className="text-xs text-[#9AA5B8] leading-snug mt-0.5">
                Automatically tracks targets instead of aiming with cursor
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoAimEnabled}
              aria-label="Toggle predictive Auto-Aim"
              onClick={onToggleAutoAim}
              className={`relative inline-flex items-center shrink-0 w-11 h-6 rounded-full border transition-colors cursor-pointer ${
                autoAimEnabled
                  ? 'bg-[#D4A048]/35 border-[#F5B041]/80'
                  : 'bg-[#1D2432] border-[#384357]'
              }`}
            >
              <span
                className={`inline-block w-4 h-4 rounded-full transition-transform ${
                  autoAimEnabled
                    ? 'translate-x-5 bg-[#F5B041]'
                    : 'translate-x-1 bg-[#9AA5B8]'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F4EFE6]">
                Cockpit Radio Chatter
              </div>
              <div className="text-xs text-[#9AA5B8] leading-snug mt-0.5">
                Story &amp; boss banter during flight (press X to dismiss)
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={radioChatterEnabled}
              aria-label="Toggle cockpit radio chatter"
              onClick={onToggleRadioChatter}
              className={`relative inline-flex items-center shrink-0 w-11 h-6 rounded-full border transition-colors cursor-pointer ${
                radioChatterEnabled
                  ? 'bg-emerald-500/35 border-emerald-400/80'
                  : 'bg-[#1D2432] border-[#384357]'
              }`}
            >
              <span
                className={`inline-block w-4 h-4 rounded-full transition-transform ${
                  radioChatterEnabled
                    ? 'translate-x-5 bg-emerald-300'
                    : 'translate-x-1 bg-[#9AA5B8]'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F4EFE6]">
                Biome Music
              </div>
              <div className="text-xs text-[#9AA5B8] leading-snug mt-0.5">
                Adaptive 1930s aviation, boss &amp; bazaar soundtrack
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!musicMuted}
              aria-label="Toggle biome music"
              onClick={onToggleMusicMute}
              className={`relative inline-flex items-center shrink-0 w-11 h-6 rounded-full border transition-colors cursor-pointer ${
                !musicMuted
                  ? 'bg-emerald-500/35 border-emerald-400/80'
                  : 'bg-[#1D2432] border-[#384357]'
              }`}
            >
              <span
                className={`inline-block w-4 h-4 rounded-full transition-transform ${
                  !musicMuted
                    ? 'translate-x-5 bg-emerald-300'
                    : 'translate-x-1 bg-[#9AA5B8]'
                }`}
              />
            </button>
          </div>

          {onToggleExtraDetails && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F4EFE6]">
                  Extra Stat Details
                </div>
                <div className="text-xs text-[#9AA5B8] leading-snug mt-0.5">
                  Show exact DPS, volley math &amp; detailed combat readouts
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showExtraDetails}
                aria-label="Toggle extra stat details"
                onClick={onToggleExtraDetails}
                className={`relative inline-flex items-center shrink-0 w-11 h-6 rounded-full border transition-colors cursor-pointer ${
                  showExtraDetails
                    ? 'bg-emerald-500/35 border-emerald-400/80'
                    : 'bg-[#1D2432] border-[#384357]'
                }`}
              >
                <span
                  className={`inline-block w-4 h-4 rounded-full transition-transform ${
                    showExtraDetails
                      ? 'translate-x-5 bg-emerald-300'
                      : 'translate-x-1 bg-[#9AA5B8]'
                  }`}
                />
              </button>
            </div>
          )}

          <VisualClarityControls
            settings={visualSettings}
            onToggleOutlines={onToggleProjectileOutlines}
            onChangeOpacity={onChangePlayerOpacity}
            highlightOpacitySlider={showBulletVisibilityTip}
            onDismissOpacityHighlight={onDismissBulletVisibilityTip}
          />
        </div>

        {/* Direct Boss Sandbox Quick Controls on Pause */}
        {isSandboxRun && (
          <div className="mb-4 px-3.5 py-3 rounded-lg bg-[#0F1828] border border-sky-400/50 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono-tabular font-bold uppercase tracking-wide text-sky-300">
                Direct Boss Sandbox
              </span>
              <span className="text-[11px] text-[#9AA5B8]">
                Save &amp; telemetry disabled
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onSandboxRestart && (
                <button
                  type="button"
                  onClick={onSandboxRestart}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#162338] hover:bg-[#1E304D] border border-sky-400/55 text-xs font-semibold text-sky-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart Boss</span>
                </button>
              )}
              {onSandboxJumpPhase &&
                ([1, 2, 3] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onSandboxJumpPhase(p)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#141D2D] hover:bg-[#1D2B42] border border-[#324563] hover:border-sky-400 text-xs font-mono-tabular font-semibold text-[#E2E8F0] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Jump Phase {p}
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* Active Bounty Retreat Warning on Pause */}
        {isBountyRun && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-[#231219] border border-rose-500/55 text-xs text-rose-100 leading-snug">
            <strong className="text-rose-300">Active Bounty Contract:</strong>{' '}
            {bountyRetriesAfterRetreat > 0
              ? `Retreating forfeits this pass's strongbox and spends 1 attempt (${bountyRetriesAfterRetreat} ${bountyRetriesAfterRetreat === 1 ? 'retry' : 'retries'} will remain on the chart).`
              : 'Retreating consumes this Bounty contract and forfeits everything in the strongbox so far.'}
          </div>
        )}

        {/* Clear Single-Line Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="wh-btn-brass min-h-[42px] px-5 py-2.5 rounded-lg text-sm font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            Resume
          </button>

          <button
            type="button"
            onClick={onReturnMap}
            className="wh-btn-steel min-h-[42px] px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Map className="w-3.5 h-3.5" />
            <span>Retreat to Map</span>
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="min-h-[42px] px-3.5 py-2.5 rounded-lg text-sm font-medium text-[#C8B99D] hover:text-[#FAF2E2] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Title
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
