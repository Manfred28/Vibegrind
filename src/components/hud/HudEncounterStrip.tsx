import { BOUNTY_VARIANT_LABELS } from '../../game/bounties';
import {
  ARMOR_TUTORIAL_COPY,
  BULLET_VISIBILITY_COPY,
  DEFENSE_STAGE_COPY,
  STAGE_ONE_COMBAT_COPY,
} from '../../game/tutorialCopy';
import type { HudSnapshot } from '../../game/types';
import { BountySealIcon } from '../BountySealIcon';
import { FactionCrest } from '../FactionCrest';
import { FACTIONS } from '../../game/factions';
import { BrassScripIcon } from '../BrassScripIcon';
import { SkyEventIcon } from '../SkyEventIcon';
import { Term } from '../Term';

export interface HudEncounterStripProps {
  hud: HudSnapshot;
  isTouchDevice: boolean;
  showTutorialBanner: boolean;
  showDefenseTutorialBanner: boolean;
  showArmorTutorialBanner: boolean;
  showBulletVisibilityBanner: boolean;
  tutorialStepText: string;
  defenseTutorialStepText: string;
  onOpenHangar: () => void;
  onOpenBazaar?: () => void;
  onAdvanceBazaarWave?: () => void;
  onFinishBossLootEarly: () => void;
  onSkipTutorial?: () => void;
  onSkipDefenseTutorial?: () => void;
  onDismissArmorTutorial?: () => void;
  onDismissBulletVisibilityTip?: () => void;
  showExtraDetails?: boolean;
}

export function HudEncounterStrip({
  hud,
  isTouchDevice,
  showTutorialBanner,
  showDefenseTutorialBanner,
  showArmorTutorialBanner,
  showBulletVisibilityBanner,
  tutorialStepText,
  defenseTutorialStepText,
  onOpenHangar,
  onOpenBazaar,
  onAdvanceBazaarWave,
  onFinishBossLootEarly,
  onSkipTutorial,
  onSkipDefenseTutorial,
  onDismissArmorTutorial,
  onDismissBulletVisibilityTip,
  showExtraDetails = false,
}: HudEncounterStripProps) {
  const activeBosses =
    hud.bosses && hud.bosses.length > 0
      ? hud.bosses
      : hud.boss
        ? [hud.boss]
        : [];
  const hasBoss = activeBosses.length > 0;
  const bountyVariantMeta = hud.bountyInfo
    ? BOUNTY_VARIANT_LABELS[hud.bountyInfo.variant]
    : null;

  return (
    <>
      {activeBosses.length === 1 && (() => {
        const boss = activeBosses[0];
        const hasIntactArmor = (boss.maxArmor ?? 0) > 0 && (boss.armor ?? 0) > 0;
        const armorPct = hasIntactArmor
          ? Math.max(0, Math.min(100, ((boss.armor ?? 0) / (boss.maxArmor ?? 1)) * 100))
          : 0;
        return (
          <div
            className={`w-full bg-[#151A24]/92 border rounded-lg px-3 sm:px-4 py-2 ${
              boss.isMiniboss ? 'border-amber-400/60' : 'border-rose-500/55'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs mb-1">
              <span className="font-display font-semibold text-[#F4EFE6] truncate">
                {boss.isMiniboss ? 'Miniboss · ' : ''}
                {boss.name}
              </span>
              <span className="font-mono-tabular shrink-0 flex items-center gap-1.5">
                {boss.invulnerable && (
                  <span className="text-violet-200 font-bold">
                    {boss.invulnLabel ?? 'INVULNERABLE · SANCTUARY'} ·
                  </span>
                )}
                {!boss.invulnerable && boss.staggered && (
                  <span className="text-amber-200 font-bold">
                    {showExtraDetails
                      ? `STAGGERED +${boss.staggerBonusPct ?? 35}% DMG ·`
                      : 'STAGGERED ·'}
                  </span>
                )}
                {hasIntactArmor && (
                  <span className="text-slate-200 font-semibold">
                    ARMOR {Math.ceil(armorPct)}% ·
                  </span>
                )}
                {boss.armorBroken && (
                  <span className="text-amber-300 font-semibold">
                    {showExtraDetails ? 'ARMOR BROKEN +25% ·' : 'ARMOR BROKEN ·'}
                  </span>
                )}
                <span className={boss.isMiniboss ? 'text-amber-300' : 'text-rose-300'}>
                  Lv {boss.level}
                  {showExtraDetails && !boss.isMiniboss ? ` · P${boss.phase}/3` : ''} ·{' '}
                  {Math.ceil((boss.hp / boss.maxHp) * 100)}%
                </span>
              </span>
            </div>
            {hasIntactArmor && (
              <div className="w-full h-1.5 rounded-xs bg-[#1E293B] overflow-hidden mb-1">
                <div
                  className="h-full bg-gradient-to-r from-slate-400 via-slate-200 to-white transition-[width] duration-75"
                  style={{ width: `${armorPct}%` }}
                />
              </div>
            )}
            <div className="w-full h-2 sm:h-2.5 rounded-xs bg-[#26202C] overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  boss.invulnerable
                    ? 'bg-gradient-to-r from-violet-400 via-fuchsia-300 to-amber-200'
                    : boss.staggered
                      ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-200'
                      : boss.isMiniboss
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                        : 'bg-gradient-to-r from-rose-600 to-amber-400'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))}%`,
                }}
              />
            </div>
          </div>
        );
      })()}

      {activeBosses.length > 1 && (
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {activeBosses.map((boss, idx) => {
            const hasIntactArmor = (boss.maxArmor ?? 0) > 0 && (boss.armor ?? 0) > 0;
            const armorPct = hasIntactArmor
              ? Math.max(0, Math.min(100, ((boss.armor ?? 0) / (boss.maxArmor ?? 1)) * 100))
              : 0;
            return (
              <div
                key={`${boss.name}-${idx}`}
                className="bg-[#151A24]/94 border border-purple-400/60 rounded-lg px-2.5 py-1.5"
              >
                <div className="flex items-center justify-between gap-1.5 text-[10.5px] sm:text-[11px] mb-1">
                  <span className="font-display font-semibold text-[#F4EFE6] truncate">
                    {boss.name}
                  </span>
                  <span className="font-mono-tabular text-purple-200 shrink-0">
                    {boss.invulnerable
                      ? 'INVULN · '
                      : boss.staggered
                        ? showExtraDetails
                          ? 'STAGGER +35% · '
                          : 'STAGGER · '
                        : ''}
                    {hasIntactArmor ? `ARM ${Math.ceil(armorPct)}% · ` : ''}
                    {boss.armorBroken ? 'BROKEN · ' : ''}
                    {showExtraDetails ? `P${boss.phase}/3 · ` : ''}
                    {Math.ceil((boss.hp / boss.maxHp) * 100)}%
                  </span>
                </div>
                {hasIntactArmor && (
                  <div className="w-full h-1 rounded-xs bg-[#1E293B] overflow-hidden mb-1">
                    <div
                      className="h-full bg-gradient-to-r from-slate-400 via-slate-200 to-white transition-[width] duration-75"
                      style={{ width: `${armorPct}%` }}
                    />
                  </div>
                )}
                <div className="w-full h-2 rounded-xs bg-[#26202C] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 via-rose-500 to-amber-400 transition-[width] duration-75"
                    style={{
                      width: `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hud.bountyInfo && bountyVariantMeta && hud.bossLootWindowSec <= 0 && (
        <div
          className={`w-full bg-[#13121E]/92 border rounded-lg px-3 py-1.5 ${
            hasBoss ? 'mt-1' : ''
          }`}
          style={{ borderColor: `${hud.bountyInfo.accentHex}75` }}
        >
          <div className="flex items-center justify-between gap-2 text-[10.5px] sm:text-[11px]">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <BountySealIcon
                variant={hud.bountyInfo.variant}
                className="w-4 h-4 shrink-0"
              />
              <span
                className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#230E1A] border border-rose-400/60 shrink-0"
                style={{ color: bountyVariantMeta.accentHex }}
              >
                BOUNTY
              </span>
              {hud.bountyInfo.variant === 'double_boss' && (
                <span className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-400/60 text-purple-200 shrink-0">
                  2× BOSS
                </span>
              )}
              {hud.bountyInfo.variant === 'boss_rush' && (
                <span className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-950/85 border border-amber-400/65 text-amber-200 shrink-0">
                  RUSH {hud.bountyInfo.bossRushStage ?? 1}/{hud.bountyInfo.bossRushRounds ?? 3}
                </span>
              )}
              {hud.bountyInfo.variant === 'convoy_intercept' && (
                <span className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-400/60 text-amber-200 shrink-0">
                  PODS {hud.bountyInfo.convoyPodsBroken ?? 0}/{hud.bountyInfo.convoyPodsTotal ?? 3}
                </span>
              )}
              {hud.bountyInfo.variant === 'stalker_hunt' && (
                <span className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-violet-950/80 border border-violet-400/60 text-violet-200 shrink-0">
                  STALKER
                </span>
              )}
              {hud.bountyInfo.variant === 'black_market_heist' && (
                <span
                  className={`font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border shrink-0 ${
                    hud.bountyInfo.heistDoubled
                      ? 'bg-rose-950/90 border-amber-300/80 text-amber-200'
                      : 'bg-rose-950/80 border-rose-400/60 text-rose-200'
                  }`}
                >
                  {hud.bountyInfo.heistDoubled ? 'HEIST 2×' : 'HEIST'}
                </span>
              )}
              {hud.bountyInfo.rivalActive && (
                <span className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-300/85 text-amber-200 animate-pulse shrink-0">
                  RIVAL {(hud.bountyInfo.rivalTimeRemainingSec ?? 0).toFixed(1)}s
                  {(hud.bountyInfo.rivalStolenCount ?? 0) > 0
                    ? ` · ×${hud.bountyInfo.rivalStolenCount}`
                    : ''}
                </span>
              )}
              {(hud.bountyInfo.maxAttempts ?? 1) > 1 && (
                <span
                  className={`font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border shrink-0 ${
                    (hud.bountyInfo.attemptNumber ?? 1) >= (hud.bountyInfo.maxAttempts ?? 1)
                      ? 'bg-rose-950/85 border-rose-400/65 text-rose-200'
                      : 'bg-teal-950/80 border-teal-400/60 text-teal-200'
                  }`}
                >
                  {(hud.bountyInfo.attemptNumber ?? 1) >= (hud.bountyInfo.maxAttempts ?? 1)
                    ? `FINAL TRY`
                    : `TRY ${hud.bountyInfo.attemptNumber ?? 1}/${hud.bountyInfo.maxAttempts}`}
                </span>
              )}
              <span aria-hidden="true" className="text-[#64748B]">·</span>
              <span
                className="font-semibold truncate"
                style={{ color: hud.bountyInfo.accentHex }}
              >
                {hud.bountyInfo.mutatorName}
                {hud.bountyInfo.secondaryMutatorName
                  ? ` + ${hud.bountyInfo.secondaryMutatorName}`
                  : ''}
              </span>
            </span>
            <span className="font-mono-tabular text-[10px] text-[#E2E8F0] shrink-0">
              Escrow {hud.bountyInfo.escrowItemCount}
              {hud.bountyInfo.escrowOrbCount > 0
                ? ` · ${hud.bountyInfo.escrowOrbCount} Tool`
                : ''}
            </span>
          </div>
          {hasBoss && hud.bountyInfo.markName && (
            <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#E9DFCB] min-w-0">
              {hud.bountyInfo.factionId && (
                <span
                  className="w-3.5 h-3.5 shrink-0 rounded-[2px] overflow-hidden border"
                  style={{ borderColor: `${FACTIONS[hud.bountyInfo.factionId].accentHex}99` }}
                >
                  <FactionCrest crestId={FACTIONS[hud.bountyInfo.factionId].crestId} />
                </span>
              )}
              <span className="truncate">
                <span className="font-mono-tabular uppercase tracking-wide text-[#A8977A]">Wanted</span>{' '}
                the <em className="not-italic font-semibold text-[#FDE68A]">{hud.bountyInfo.markName}</em>
              </span>
            </div>
          )}
          {!hasBoss && (
            <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-[#9AA5B8]">
              <span className="truncate">
                {hud.bountyInfo.mutatorShortRule}
                {hud.bountyInfo.secondaryMutatorShortRule
                  ? ` · ${hud.bountyInfo.secondaryMutatorShortRule}`
                  : ''}
              </span>
              <span className="font-mono-tabular text-[#CBD5E1] shrink-0">
                {showExtraDetails &&
                hud.bountyInfo.scaledAttackLevel !== undefined &&
                hud.bountyInfo.scaledAttackLevel !== hud.bountyInfo.scaledLevel
                  ? `HP Lv ${hud.bountyInfo.scaledLevel} · Atk Lv ${hud.bountyInfo.scaledAttackLevel}`
                  : `Lv ${hud.bountyInfo.scaledLevel}`}
              </span>
            </div>
          )}
        </div>
      )}

      {!hasBoss && hud.waveModifier && hud.bossLootWindowSec <= 0 && (
        <div
          className={`w-full bg-[#111622]/90 border rounded-lg px-3 sm:px-3.5 py-2 ${
            hud.bountyInfo ? 'mt-1' : ''
          }`}
          style={{ borderColor: `${hud.waveModifier.accentHex}70` }}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
            <span
              className="font-display font-semibold truncate inline-flex items-center gap-1.5"
              style={{ color: hud.waveModifier.accentHex }}
            >
              <SkyEventIcon id={hud.waveModifier.id} size={20} />
              <span className="truncate">{hud.waveModifier.name}</span>
            </span>
            <span className="font-mono-tabular text-[10px] sm:text-[11px] text-[#CBD5E1] shrink-0">
              {hud.waveModifier.lootSummary}
            </span>
          </div>

          {hud.waveModifier.id === 'hold_the_line' &&
            hud.waveModifier.progress !== undefined && (
              <div className="mt-1">
                <div className="text-[10px] sm:text-[11px] text-[#CBD5E1] mb-1 truncate">
                  {hud.waveModifier.shortRule}
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular mb-1">
                  <span
                    className={
                      hud.waveModifier.statusLabel === 'HOLDING' ||
                      hud.waveModifier.statusLabel === 'SECURED'
                        ? 'text-emerald-300 font-semibold'
                        : 'text-amber-300 font-semibold'
                    }
                  >
                    {hud.waveModifier.statusLabel}
                    {hud.waveModifier.intensityTier &&
                      hud.waveModifier.statusLabel !== 'SECURED' && (
                        <span className="text-[#9AA5B8] font-normal">
                          {' '}· Intensity {hud.waveModifier.intensityTier}/3
                        </span>
                      )}
                  </span>
                  <span className="text-[#F4EFE6] font-semibold">
                    {Math.round(hud.waveModifier.progress * 100)}%
                  </span>
                </div>
                <div className="w-full h-1.5 sm:h-2 rounded-xs bg-[#1C2536] overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.waveModifier.statusLabel === 'PAUSED'
                        ? 'bg-amber-400'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-300'
                    }`}
                    style={{
                      width: `${Math.max(0, Math.min(100, hud.waveModifier.progress * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

          {hud.waveModifier.id === 'treasure_cat' && (
            <div className="mt-1.5">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular mb-1">
                <span className="text-amber-300 font-semibold">
                  {hud.waveModifier.statusLabel}
                  {hud.waveModifier.treasureCatDir !== undefined &&
                    hud.waveModifier.treasureCatHpPct !== undefined && (
                      <span className="ml-1 text-[#F4EFE6]">
                        {hud.waveModifier.treasureCatDir > 0 ? '→' : '←'}
                      </span>
                    )}
                </span>
                {hud.waveModifier.treasureCatHpPct !== undefined ? (
                  <span className="text-[#F4EFE6]">
                    HP {hud.waveModifier.treasureCatHpPct}%
                    {hud.waveModifier.treasureCatEtaSec !== undefined && (
                      <span className="text-[#9AA5B8]">
                        {' '}· {hud.waveModifier.treasureCatEtaSec}s left
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-[#9AA5B8]">
                    {hud.waveModifier.shortRule}
                  </span>
                )}
              </div>
              {hud.waveModifier.treasureCatHpPct !== undefined && (
                <div className="w-full h-1.5 sm:h-2 rounded-xs bg-[#26202C] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-[width] duration-75"
                    style={{
                      width: `${Math.max(0, Math.min(100, hud.waveModifier.treasureCatHpPct))}%`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {hud.waveModifier.id !== 'hold_the_line' &&
            hud.waveModifier.id !== 'treasure_cat' && (
              <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-[#9AA5B8]">
                <span className="truncate">{hud.waveModifier.shortRule}</span>
                {hud.waveModifier.statusLabel && (
                  <span className="font-mono-tabular text-[#CBD5E1] shrink-0">
                    {hud.waveModifier.statusLabel}
                  </span>
                )}
              </div>
            )}
        </div>
      )}

      {hud.bossLootWindowSec > 0 && (
        <div className="pointer-events-auto mt-1.5 flex items-center gap-2.5 bg-[#151A24]/95 border border-emerald-400/60 rounded-lg px-3 py-1.5 text-xs">
          <span className="text-emerald-300 font-semibold font-mono-tabular">
            Scoop Spoils ({hud.bossLootWindowSec.toFixed(1)}s)
          </span>
          <button
            type="button"
            onClick={onFinishBossLootEarly}
            className="min-h-[36px] px-3 py-1 rounded bg-emerald-400 text-[#0B111E] font-semibold hover:bg-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            Continue
          </button>
        </div>
      )}

      {hud.awaitingBazaarWaveAdvance && (
        <div className="pointer-events-auto mt-1.5 w-full bg-[#151722]/95 border border-[#D4A048]/70 rounded-lg px-3 py-2 shadow-lg shadow-black/50 flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-[11px] font-display font-semibold text-[#FDE047] leading-tight">
              Gilded Baron Docked · Sky Clear
            </div>
            <div className="text-[10px] text-[#9AA5B8]">
              Shop the Bazaar or inspect Hangar (Tab) before advancing
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenBazaar && (
              <button
                type="button"
                onClick={onOpenBazaar}
                className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#D4A048] hover:bg-[#E4B45E] text-[#0B111E] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BrassScripIcon size={14} />
                <span>{isTouchDevice ? 'Open Bazaar' : 'Open Bazaar (E)'}</span>
              </button>
            )}
            {onAdvanceBazaarWave && (
              <button
                type="button"
                onClick={onAdvanceBazaarWave}
                className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#1B2334] hover:bg-[#253048] border border-[#3B4861] text-[#F4EFE6] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {isTouchDevice ? 'Next Wave' : 'Next Wave (Enter)'}
              </button>
            )}
          </div>
        </div>
      )}

      {hud.waveBannerText &&
        hud.bossLootWindowSec <= 0 &&
        !hud.boss &&
        !hud.awaitingBazaarWaveAdvance && (
          <div className="mt-1 px-3 py-1 rounded-lg bg-[#111622]/85 border border-[#D4A048]/40 text-xs sm:text-sm font-display font-semibold text-[#F5B041] text-center">
            {hud.waveBannerText}
          </div>
        )}

      {showTutorialBanner && (
        <div
          data-testid="hud-stage1-briefing"
          className="pointer-events-auto mt-1 w-full bg-[#0B1220]/76 backdrop-blur-[2px] border border-sky-400/45 rounded-md px-2.5 py-1.5 flex items-center justify-between gap-2 shadow-md shadow-black/35"
        >
          <div className="min-w-0 leading-snug">
            <span className="text-[10px] font-mono-tabular font-semibold uppercase tracking-wide text-sky-300 mr-1.5">
              {STAGE_ONE_COMBAT_COPY.hudTitle} ·
            </span>
            <span className="text-[11px] text-[#F4EFE6]">
              {tutorialStepText}
            </span>
          </div>
          {onSkipTutorial && (
            <button
              type="button"
              onClick={onSkipTutorial}
              className="shrink-0 px-2 py-1 rounded bg-[#182234]/90 hover:bg-[#26324A] border border-[#334155] text-[10.5px] font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Skip
            </button>
          )}
        </div>
      )}

      {showDefenseTutorialBanner && (
        <div
          data-testid="hud-defense-pickup-line"
          className="pointer-events-auto mt-1 w-full bg-[#0B1220]/76 backdrop-blur-[2px] border border-emerald-400/45 rounded-md px-2.5 py-1.5 flex items-center justify-between gap-2 shadow-md shadow-black/35"
        >
          <div className="min-w-0 leading-snug">
            <span className="text-[10px] font-mono-tabular font-semibold uppercase tracking-wide text-emerald-300 mr-1.5">
              {DEFENSE_STAGE_COPY.hudLabel} ·
            </span>
            <span className="text-[11px] text-[#F4EFE6]">
              {defenseTutorialStepText}
            </span>
          </div>
          {onSkipDefenseTutorial && (
            <button
              type="button"
              onClick={onSkipDefenseTutorial}
              className="shrink-0 px-2 py-1 rounded bg-[#182234]/90 hover:bg-[#26324A] border border-[#334155] text-[10.5px] font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Got it
            </button>
          )}
        </div>
      )}

      {showArmorTutorialBanner && (
        <div
          data-testid="hud-armor-briefing"
          className="pointer-events-auto mt-1.5 w-full bg-[#111724]/90 border border-slate-300/60 rounded-lg px-3 py-2 flex items-center justify-between gap-2.5 shadow-lg shadow-black/50"
        >
          <div className="min-w-0">
            <div className="text-[10px] font-mono-tabular font-semibold uppercase tracking-wide text-slate-200">
              {(hud.stageArmorBreaks ?? 0) > 0
                ? ARMOR_TUTORIAL_COPY.brokenFollowUp
                : ARMOR_TUTORIAL_COPY.title}
            </div>
            <div className="text-[11px] sm:text-xs text-[#F4EFE6] leading-snug mt-0.5">
              {(hud.stageArmorBreaks ?? 0) > 0 ? (
                <span>
                  <Term id="armor_broken">{ARMOR_TUTORIAL_COPY.termBroken}</Term>
                  {ARMOR_TUTORIAL_COPY.brokenFollowUpSuffix}
                </span>
              ) : (
                <span>
                  {ARMOR_TUTORIAL_COPY.prefix}
                  <Term id="armor_shell">{ARMOR_TUTORIAL_COPY.termShell}</Term>
                  {ARMOR_TUTORIAL_COPY.middle}
                  <Term id="armor_broken">{ARMOR_TUTORIAL_COPY.termBroken}</Term>
                  {ARMOR_TUTORIAL_COPY.suffix}
                </span>
              )}
            </div>
          </div>
          {onDismissArmorTutorial && (
            <button
              type="button"
              onClick={onDismissArmorTutorial}
              className="shrink-0 px-2.5 py-1.5 rounded-md bg-[#1B2435] hover:bg-[#26324A] border border-slate-400/50 text-[11px] font-medium text-[#E2E8F0] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Got it
            </button>
          )}
        </div>
      )}

      {showBulletVisibilityBanner && (
        <div className="pointer-events-auto mt-1.5 w-full bg-[#0E1924]/92 border border-cyan-400/65 rounded-lg px-3 py-2 flex items-center justify-between gap-2.5 shadow-lg shadow-black/50">
          <div className="min-w-0">
            <div className="text-[10px] font-mono-tabular font-semibold uppercase tracking-wide text-cyan-300">
              {BULLET_VISIBILITY_COPY.title}
            </div>
            <div className="text-[11px] sm:text-xs text-[#F4EFE6] leading-snug mt-0.5">
              {BULLET_VISIBILITY_COPY.body}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenHangar}
              className="px-2.5 py-1.5 rounded-md bg-cyan-400 hover:bg-cyan-300 text-[#07131E] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Hangar
            </button>
            {onDismissBulletVisibilityTip && (
              <button
                type="button"
                onClick={onDismissBulletVisibilityTip}
                className="px-2 py-1.5 rounded-md bg-[#1B2435] hover:bg-[#26324A] border border-[#334155] text-[11px] font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
              >
                Got it
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
