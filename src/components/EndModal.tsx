import {
  ArrowRight,
  Compass,
  Download,
  Map,
  PackageCheck,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import { BOUNTY_VARIANT_LABELS } from '../game/bounties';
import {
  ENDLESS_DARK_MAX_STAGE,
  getNextStageConfig,
  StageConfig,
} from '../game/campaign';
import { CRAFT_ORB_META } from '../game/craftOrbs';
import type { CollectedLootPayload } from '../game/engine';
import type { FarmingRecommendation } from '../game/farmingAdvisor';
import { RARITY_META, RunStats, VisualSettings } from '../game/types';
import { BountySealIcon } from './BountySealIcon';
import { BrassScripIcon } from './BrassScripIcon';
import { CraftOrbIcon } from './CraftOrbIcon';
import { PowerCubeIcon } from './defense/CubeGlyph';
import { RelicIcon } from './defense/RelicIcon';
import { ModuleIcon } from './hangar/ModuleIcon';
import { WeaponIcon } from './hangar/WeaponIcon';
import { ItemLevelBadge } from './ItemLevelBadge';
import { ITEM_ICON_META, ItemIconKind, ItemTypeIcon } from './ItemTypeIcon';
import { VisualClarityControls } from './VisualClarityControls';

interface EndModalProps {
  variant: 'PAUSED' | 'VICTORY' | 'GAME_OVER';
  stage: StageConfig;
  stats: RunStats;
  stageLoot: CollectedLootPayload[];
  visualSettings: VisualSettings;
  onToggleProjectileOutlines: () => void;
  onChangePlayerOpacity: (opacity: number) => void;
  autoAimEnabled: boolean;
  onToggleAutoAim: () => void;
  musicMuted: boolean;
  onToggleMusicMute: () => void;
  radioChatterEnabled: boolean;
  onToggleRadioChatter: () => void;
  onResume?: () => void;
  onNextStage?: () => void;
  onOpenHangar: () => void;
  onRetryStage: () => void;
  onReturnMap: () => void;
  onReturnTitle: () => void;
  onExportStatsMd?: () => void;
  onExportStatsJson?: () => void;
  playtestRecordCount?: number;
  showFarmingTip?: boolean;
  onDismissFarmingTip?: () => void;
  showBulletVisibilityTip?: boolean;
  onDismissBulletVisibilityTip?: () => void;
  farmingRecommendation?: FarmingRecommendation | null;
  onLaunchFarmStage?: (stage: StageConfig) => void;
  isBountyRun?: boolean;
}

const PILOT_PORTRAIT_URL =
  './src/assets/images/barnaby_pilot_portrait_1795805155837.jpg';

function formatLootItem(item: CollectedLootPayload): {
  kindLabel: string;
  iconKind: ItemIconKind;
  name: string;
  rarity: keyof typeof RARITY_META;
  itemLevel?: number;
} {
  if (item.kind === 'weapon') {
    return {
      kindLabel: 'Weapon',
      iconKind: 'weapon',
      name: `${item.weapon.name} (${item.weapon.totalSlots}s)`,
      rarity: item.weapon.rarity,
      itemLevel: item.weapon.itemLevel,
    };
  }
  if (item.kind === 'module') {
    return {
      kindLabel: item.module.kind === 'projectile' ? 'Attack' : 'Module',
      iconKind: item.module.kind,
      name: item.module.name,
      rarity: item.module.rarity,
      itemLevel: item.module.itemLevel,
    };
  }
  if (item.kind === 'cube') {
    return {
      kindLabel: 'Cube',
      iconKind: 'cube',
      name: item.cube.name,
      rarity: item.cube.rarity,
      itemLevel: item.cube.itemLevel,
    };
  }
  if (item.kind === 'orb') {
    const meta = CRAFT_ORB_META[item.craftOrbId];
    return {
      kindLabel: 'Craft Orb',
      iconKind: 'module',
      name: meta.name,
      rarity: meta.rarity,
    };
  }
  if (item.kind === 'warrant') {
    return {
      kindLabel: 'Warrant',
      iconKind: 'boss',
      name: 'Bounty Warrant',
      rarity: 'warden',
    };
  }
  return {
    kindLabel: 'Relic',
    iconKind: 'relic',
    name: item.relic.name,
    rarity: 'mythic',
  };
}

export function EndModal({
  variant,
  stage,
  stats,
  stageLoot,
  visualSettings,
  onToggleProjectileOutlines,
  onChangePlayerOpacity,
  autoAimEnabled,
  onToggleAutoAim,
  musicMuted,
  onToggleMusicMute,
  radioChatterEnabled,
  onToggleRadioChatter,
  onResume,
  onNextStage,
  onOpenHangar,
  onRetryStage,
  onReturnMap,
  onReturnTitle,
  onExportStatsMd,
  onExportStatsJson,
  playtestRecordCount = 0,
  showFarmingTip = false,
  onDismissFarmingTip,
  showBulletVisibilityTip = false,
  onDismissBulletVisibilityTip,
  farmingRecommendation = null,
  onLaunchFarmStage,
  isBountyRun = false,
}: EndModalProps) {
  const nextStage = getNextStageConfig(stage);
  const damageDealt = stats.damageDealt ?? 0;
  const hullTaken = stats.damageTakenHull ?? 0;
  const shieldTaken = stats.damageTakenShield ?? 0;
  const totalTaken = hullTaken + shieldTaken;
  const hitsTaken = stats.hitsTaken ?? 0;
  const durationSec = stats.durationSec ?? 0;
  const bountyOutcome = stats.bountyOutcome ?? null;
  const bountyMeta = bountyOutcome
    ? BOUNTY_VARIANT_LABELS[bountyOutcome.variant]
    : null;

  const isEndlessCapClear =
    Boolean(stage.isEndlessDark) && stage.endlessDepth === ENDLESS_DARK_MAX_STAGE;

  const title =
    variant === 'VICTORY'
      ? bountyOutcome && bountyMeta
        ? `${bountyMeta.title} Cleared`
        : isEndlessCapClear
          ? 'The Endless Dark Conquered'
          : stage.isEndlessDark
            ? stage.isBossStage
              ? `Depth ${stage.code} Cleared`
              : `Depth ${stage.code} Secured`
            : stage.isBossStage
              ? `Act ${stage.actNumber} Cleared`
              : `Stage ${stage.code} Cleared`
      : variant === 'PAUSED'
        ? 'Flight Paused'
        : bountyOutcome && bountyMeta
          ? `${bountyMeta.title} Failed`
          : 'Biplane Downed';

  const subtitle =
    variant === 'VICTORY'
      ? bountyOutcome
        ? `${stage.code} ${stage.name} · Escrow loot released & Bounty spoils delivered to Hangar.`
        : isEndlessCapClear
          ? 'Arch-Baroness Nyx Form V defeated · You reached the bottom of The Endless Dark!'
          : stage.isEndlessDark
            ? stage.isBossStage
              ? 'Arch-Baroness Nyx defeated · Deeper Void strata unlocked!'
              : `${stage.name} cleared · Drops kept in Hangar.`
            : stage.isBossStage
              ? stage.actNumber === 4
                ? `${stage.finaleName} defeated · The Endless Dark unlocked!`
                : `${stage.finaleName} defeated · Act ${stage.actNumber + 1} unlocked!`
              : `${stage.name} secured · Drops kept in Hangar.`
      : variant === 'PAUSED'
        ? `${stage.isEndlessDark ? 'Depth' : 'Stage'} ${stage.code} · ${stage.name}`
        : bountyOutcome
          ? 'One-attempt contract expired · Escrow loot forfeited · Stage restored to normal.'
          : `${stage.isEndlessDark ? 'Depth' : 'Stage'} ${stage.code} failed · All collected drops were kept in your Hangar.`;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070B14]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-[580px] max-h-[90vh] overflow-y-auto rounded-xl bg-[#141923] border border-[#D4A048]/45 p-6 shadow-2xl shadow-black/70">
        <div className="flex items-center gap-4 mb-5">
          <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#D4A048]/60 bg-[#1D2432] shrink-0">
            <img
              src={PILOT_PORTRAIT_URL}
              alt="Barnaby pilot emblem"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-110"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F4EFE6]">
              {title}
            </h2>
            <p className="text-xs text-[#9AA5B8] mt-0.5 leading-snug">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Clean Tabular Run Telemetry */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-4 border-y border-[#262E3E] mb-4">
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Stage & Time</div>
            <div className="text-base font-mono-tabular font-semibold text-[#F4EFE6]">
              {stage.code} · {durationSec.toFixed(1)}s
            </div>
            <div className="text-[10px] font-mono-tabular text-[#64748B]">
              Wave {stats.waveReached}/{stage.totalWaves}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Damage Dealt</div>
            <div className="text-base font-mono-tabular font-semibold text-[#F5B041]">
              {damageDealt.toLocaleString()}
            </div>
            <div className="text-[10px] font-mono-tabular text-[#64748B]">
              {stats.kills} kills · {stats.score.toLocaleString()} pts
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Damage Taken</div>
            <div className="text-base font-mono-tabular font-semibold text-rose-300">
              {totalTaken.toLocaleString()}
            </div>
            <div className="text-[10px] font-mono-tabular text-[#64748B]">
              {hullTaken}H · {shieldTaken}ES · {hitsTaken} hit{hitsTaken === 1 ? '' : 's'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Drops Kept</div>
            <div className="text-base font-mono-tabular font-semibold text-emerald-300">
              {stageLoot.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Peak Shots</div>
            <div className="text-base font-mono-tabular font-semibold text-sky-300">
              {stats.peakBullets}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Overcharges</div>
            <div className="text-base font-mono-tabular font-semibold text-emerald-300">
              {stats.overchargeEvents}
            </div>
          </div>
        </div>

        {/* Bounty Contract Settlement Panel */}
        {bountyOutcome && bountyMeta && (
          <div
            className={`mb-4 rounded-lg border p-3.5 space-y-2.5 ${
              bountyOutcome.cleared
                ? 'bg-[#171424] border-purple-400/55'
                : 'bg-[#1F1218] border-rose-500/55'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BountySealIcon
                  variant={bountyOutcome.variant}
                  className="w-6 h-6 shrink-0"
                />
                <div className="min-w-0">
                  <div
                    className="text-xs font-display font-bold truncate"
                    style={{ color: bountyMeta.accentHex }}
                  >
                    {bountyMeta.title} · {bountyOutcome.mutatorName}
                  </div>
                  <div className="text-[10.5px] font-mono-tabular text-[#9AA5B8]">
                    Scaled Enemy Lv {bountyOutcome.scaledLevel} · One-Attempt Contract Consumed
                  </div>
                </div>
              </div>
              <span
                className={`text-[11px] font-mono-tabular font-semibold shrink-0 ${
                  bountyOutcome.cleared ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {bountyOutcome.cleared ? 'ESCROW RELEASED' : 'ESCROW FORFEITED'}
              </span>
            </div>

            {bountyOutcome.cleared ? (
              <div className="space-y-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px] text-[#CBD5E1]">
                  <span>
                    Escrow Gear:{' '}
                    <strong className="text-emerald-300">
                      {bountyOutcome.escrowItems.length}
                    </strong>
                  </span>
                  <span>
                    Bonus Spoils:{' '}
                    <strong className="text-purple-300">
                      {bountyOutcome.cacheGear.length}
                    </strong>
                  </span>
                  {bountyOutcome.escrowScrip > 0 && (
                    <span className="inline-flex items-center gap-1 text-[#FDE047]">
                      <BrassScripIcon size={12} />+
                      {bountyOutcome.escrowScrip.toLocaleString()} Scrip
                    </span>
                  )}
                </div>

                {(bountyOutcome.escrowOrbs.length > 0 ||
                  bountyOutcome.cacheOrbs.length > 0) && (
                  <div className="pt-1.5 border-t border-[#2D2542] space-y-1">
                    <div className="text-[10.5px] font-mono-tabular uppercase tracking-wide text-purple-300">
                      Craft Orbs Secured
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[...bountyOutcome.escrowOrbs, ...bountyOutcome.cacheOrbs].map(
                        (orbId, idx) => {
                          const orbMeta = CRAFT_ORB_META[orbId];
                          return (
                            <span
                              key={`${orbId}-${idx}`}
                              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-semibold ${orbMeta.bgClass} ${orbMeta.borderClass} ${orbMeta.textClass}`}
                            >
                              <CraftOrbIcon orbId={orbId} className="w-4 h-4 shrink-0" />
                              <span>{orbMeta.name}</span>
                            </span>
                          );
                        }
                      )}
                    </div>
                  </div>
                )}

                {bountyOutcome.scriptedFirstOrb && (
                  <div className="px-2.5 py-2 rounded-md bg-sky-950/55 border border-sky-400/50 text-[11.5px] text-sky-100 leading-snug">
                    <strong className="text-sky-300">First Bounty Clear!</strong>{' '}
                    You earned a <strong className="text-[#F4EFE6]">Temper Forge</strong> Craft Orb. Open the{' '}
                    <strong className="text-[#F5B041]">Hangar</strong> to temper any module to a higher rarity.
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-1.5 text-xs text-rose-100/90">
                <div className="font-mono-tabular text-[11px] text-rose-200">
                  Forfeited Escrow: {bountyOutcome.escrowItems.length} gear
                  {bountyOutcome.escrowOrbs.length > 0
                    ? ` · ${bountyOutcome.escrowOrbs.length} Craft Orb${bountyOutcome.escrowOrbs.length === 1 ? '' : 's'}`
                    : ''}
                  {bountyOutcome.escrowScrip > 0
                    ? ` · ${bountyOutcome.escrowScrip.toLocaleString()} Brass Scrip`
                    : ''}
                </div>
                {bountyOutcome.escrowItems.length > 0 && (
                  <div className="max-h-[72px] overflow-y-auto text-[11px] text-[#CBD5E1] space-y-0.5 pr-1">
                    {bountyOutcome.escrowItems.map((lost, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2">
                        <span className={`truncate ${RARITY_META[lost.rarity].textClass}`}>
                          {lost.label}
                        </span>
                        <span className="font-mono-tabular text-[10px] text-[#9AA5B8] shrink-0">
                          Lv {lost.itemLevel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Stage Bonus Hint */}
        {!bountyOutcome && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-[#0F141F] border border-[#242E42] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#CBD5E1] inline-flex items-center gap-1.5">
              <ItemTypeIcon type={stage.dropBias} className="w-3.5 h-3.5" />
              <span className={ITEM_ICON_META[stage.dropBias].colorClass}>
                {stage.dropBiasLabel}
              </span>
            </span>
            <span className="text-[#9AA5B8]">{stage.dropBiasDetail}</span>
          </div>
        )}

        {/* Post-Defeat Targeted Farming Recommendation */}
        {variant === 'GAME_OVER' && farmingRecommendation && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#171A24] border border-[#D4A048]/50 text-xs text-[#E2E8F0] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F5B041] inline-flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>Suggested Farm · {farmingRecommendation.headline}</span>
              </span>
              <span className="font-mono-tabular text-[10px] text-[#9AA5B8]">
                Lv {farmingRecommendation.targetIlvl}
              </span>
            </div>
            <p className="text-[#CBD5E1] leading-snug">
              {farmingRecommendation.detail}{' '}
              Try{' '}
              <strong className={ITEM_ICON_META[farmingRecommendation.recommendedStage.dropBias].colorClass}>
                {farmingRecommendation.recommendedStage.code}{' '}
                {farmingRecommendation.recommendedStage.name} (
                {farmingRecommendation.recommendedStage.dropBiasLabel})
              </strong>
              .
            </p>
            {onLaunchFarmStage &&
              farmingRecommendation.recommendedStage.id !== stage.id && (
                <button
                  type="button"
                  onClick={() => onLaunchFarmStage(farmingRecommendation.recommendedStage)}
                  className="px-3 py-1.5 rounded-md bg-[#21293B] hover:bg-[#2A354D] border border-[#D4A048]/55 text-xs font-semibold text-[#F5B041] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ItemTypeIcon
                    type={farmingRecommendation.recommendedStage.dropBias}
                    className="w-3.5 h-3.5"
                  />
                  <span>
                    {farmingRecommendation.isRepeat ? 'Farm' : 'Fly'}{' '}
                    {farmingRecommendation.recommendedStage.code} (
                    {farmingRecommendation.recommendedStage.dropBiasLabel})
                  </span>
                </button>
              )}
          </div>
        )}

        {/* Post-Clear Module Farming Tip (shown after clearing Stage 1-2) */}
        {variant === 'VICTORY' && showFarmingTip && stage.id === 'act1-2' && (
          <div className="mb-4 px-3 py-2.5 rounded-lg bg-[#0F1B28] border border-sky-400/50 text-xs text-[#E2E8F0] flex items-center justify-between gap-2.5">
            <span className="leading-snug">
              <strong className="text-sky-300">Farming Tip:</strong> Hit{' '}
              <strong className="text-emerald-300">Repeat 1-2</strong> anytime to farm extra modifiers &amp; triggers for your weapon chain (or repeat <strong className="text-orange-300">1-1</strong> for Attack Projectiles).
            </span>
            {onDismissFarmingTip && (
              <button
                type="button"
                onClick={onDismissFarmingTip}
                className="shrink-0 px-2.5 py-1 rounded bg-[#1A273B] hover:bg-[#243652] border border-sky-400/40 text-[11px] font-semibold text-sky-200 cursor-pointer whitespace-nowrap"
              >
                Got it
              </button>
            )}
          </div>
        )}

        {/* Collected Drops Manifest on Stage Clear or Defeat */}
        {(variant === 'VICTORY' || (variant === 'GAME_OVER' && stageLoot.length > 0)) && (
          <div className="mb-5">
            <div className="flex items-center justify-between gap-2 text-xs mb-2">
              <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <PackageCheck className="w-3.5 h-3.5" />
                <span>Stage Drops Collected ({stageLoot.length})</span>
              </span>
              <span className="text-[#9AA5B8]">Kept in Hangar</span>
            </div>

            {stageLoot.length === 0 ? (
              <div className="text-xs text-[#64748B] py-2">
                No drops collected during this stage.
              </div>
            ) : (
              <div className="max-h-[144px] overflow-y-auto space-y-1.5 pr-1">
                {stageLoot.map((item, idx) => {
                  const formatted = formatLootItem(item);
                  const meta = RARITY_META[formatted.rarity];
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0F141F] border border-[#242E42] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {item.kind === 'weapon' ? (
                          <WeaponIcon archetypeId={item.weapon.archetypeId} size={24} />
                        ) : item.kind === 'module' ? (
                          <ModuleIcon module={item.module} size={24} />
                        ) : item.kind === 'cube' ? (
                          <PowerCubeIcon type={item.cube.cubeType} size={24} />
                        ) : item.kind === 'orb' ? (
                          <CraftOrbIcon orbId={item.craftOrbId} className="w-6 h-6 shrink-0" />
                        ) : item.kind === 'warrant' ? (
                          <BountySealIcon variant="standard" className="w-6 h-6 shrink-0" />
                        ) : (
                          <RelicIcon relicId={item.relic.relicId} size={24} />
                        )}
                        <span className={`text-[11px] font-semibold shrink-0 ${meta.textClass}`}>
                          {formatted.kindLabel}
                        </span>
                        <span className="text-[#F4EFE6] truncate">
                          {formatted.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {formatted.itemLevel !== undefined && (
                          <ItemLevelBadge level={formatted.itemLevel} size="xs" />
                        )}
                        <span className={`text-[10px] ${meta.textClass}`}>
                          {meta.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Combat Controls & Visual Clarity Settings during Pause */}
        {variant === 'PAUSED' && (
          <div className="pb-5 mb-5 border-b border-[#262E3E] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F4EFE6]">
                  Predictive Auto-Aim (Q)
                </div>
                <div className="text-[11px] text-[#9AA5B8] leading-snug mt-0.5">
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
                <div className="text-[11px] text-[#9AA5B8] leading-snug mt-0.5">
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
                <div className="text-[11px] text-[#9AA5B8] leading-snug mt-0.5">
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

            <VisualClarityControls
              settings={visualSettings}
              onToggleOutlines={onToggleProjectileOutlines}
              onChangeOpacity={onChangePlayerOpacity}
              highlightOpacitySlider={showBulletVisibilityTip}
              onDismissOpacityHighlight={onDismissBulletVisibilityTip}
            />
          </div>
        )}

        {/* Active Bounty Retreat Warning on Pause */}
        {variant === 'PAUSED' && isBountyRun && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-[#231219] border border-rose-500/55 text-xs text-rose-100 leading-snug">
            <strong className="text-rose-300">Active Bounty Contract:</strong>{' '}
            Retreating consumes this one-attempt Bounty and forfeits all Escrow loot collected so far.
          </div>
        )}

        {/* Clear Single-Line Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {variant === 'PAUSED' && onResume && (
            <button
              type="button"
              onClick={onResume}
              className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Resume
            </button>
          )}

          {variant === 'VICTORY' && onNextStage && !isEndlessCapClear && !bountyOutcome && (
            <button
              type="button"
              onClick={onNextStage}
              className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Next: {nextStage.code}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {variant === 'VICTORY' && (
            <button
              type="button"
              onClick={onRetryStage}
              title={`Repeat ${stage.code} · Bonus: ${stage.dropBiasLabel}`}
              className="min-h-[42px] px-4 py-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273144] border border-emerald-400/45 text-sm font-medium text-emerald-200 hover:text-emerald-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-300" />
              <span>{bountyOutcome ? `Fly Normal ${stage.code}` : `Repeat ${stage.code}`}</span>
              <span
                className={`ml-0.5 pl-1.5 border-l border-[#334155] inline-flex items-center gap-0.5 text-xs font-mono-tabular font-semibold ${ITEM_ICON_META[stage.dropBias].colorClass}`}
              >
                <span>+</span>
                <ItemTypeIcon type={stage.dropBias} className="w-3.5 h-3.5" />
              </span>
            </button>
          )}

          {variant === 'GAME_OVER' && (
            <button
              type="button"
              onClick={onRetryStage}
              title={`Retry ${stage.code} · Bonus: ${stage.dropBiasLabel}`}
              className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{bountyOutcome ? `Fly Normal ${stage.code}` : `Retry ${stage.code}`}</span>
              <span className="ml-0.5 pl-1.5 border-l border-[#0B111E]/25 inline-flex items-center gap-0.5 text-xs font-mono-tabular font-bold">
                <span>+</span>
                <ItemTypeIcon type={stage.dropBias} className="w-3.5 h-3.5" inheritColor />
              </span>
            </button>
          )}

          {(variant === 'VICTORY' || variant === 'GAME_OVER') && (
            <button
              type="button"
              onClick={onOpenHangar}
              className="min-h-[42px] px-4 py-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273144] border border-[#D4A048]/45 text-sm font-medium text-[#F4EFE6] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5 text-[#D4A048]" />
              <span>Hangar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReturnMap}
            className="min-h-[42px] px-4 py-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273144] border border-[#333A48] text-sm font-medium text-[#CBD5E1] hover:text-[#F4EFE6] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Map className="w-3.5 h-3.5" />
            <span>{variant === 'PAUSED' ? 'Retreat to Map' : 'Campaign Map'}</span>
          </button>

          {variant === 'PAUSED' && (
            <button
              type="button"
              onClick={onReturnTitle}
              className="min-h-[42px] px-3.5 py-2.5 rounded-lg text-sm font-medium text-[#9AA5B8] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Title
            </button>
          )}
        </div>

        {/* Direct 1-Click Run Stats Export Bar */}
        {(variant === 'VICTORY' || variant === 'GAME_OVER') &&
          (onExportStatsMd || onExportStatsJson) && (
            <div className="mt-4 pt-3 border-t border-[#222B3D] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-mono-tabular text-[#9AA5B8]">
                Run Log · {playtestRecordCount} stage{playtestRecordCount === 1 ? '' : 's'}
              </span>
              <div className="flex items-center gap-2">
                {onExportStatsMd && (
                  <button
                    type="button"
                    disabled={playtestRecordCount === 0}
                    onClick={onExportStatsMd}
                    className="px-2.5 py-1.5 rounded-md bg-[#182030] hover:bg-[#222D44] disabled:opacity-40 border border-[#32405B] hover:border-emerald-400 text-[#E2E8F0] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3 h-3 text-emerald-300" />
                    <span>Export Stats (.md)</span>
                  </button>
                )}
                {onExportStatsJson && (
                  <button
                    type="button"
                    disabled={playtestRecordCount === 0}
                    onClick={onExportStatsJson}
                    className="px-2.5 py-1.5 rounded-md bg-[#182030] hover:bg-[#222D44] disabled:opacity-40 border border-[#32405B] hover:border-sky-400 text-[#E2E8F0] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3 h-3 text-sky-300" />
                    <span>JSON</span>
                  </button>
                )}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
