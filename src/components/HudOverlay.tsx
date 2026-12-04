import { Crosshair, Lock, Pause, Volume2, VolumeX, Wrench } from 'lucide-react';
import {
  CastPlan,
  HudSnapshot,
  ModuleItem,
  PickupToast,
  RARITY_META,
  SortieMode,
  WeaponItem,
} from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { ModuleIcon } from './hangar/ModuleIcon';
import { WeaponIcon } from './hangar/WeaponIcon';
import { ItemLevelBadge } from './ItemLevelBadge';
import { RadioChatterOverlay } from './RadioChatterOverlay';
import { SkyEventIcon } from './SkyEventIcon';
import type { ActiveRadioDisplay } from '../hooks/useRadioChatter';

interface HudOverlayProps {
  hud: HudSnapshot;
  weapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  castPlan: CastPlan;
  sortieMode: SortieMode;
  muted: boolean;
  autoAimEnabled: boolean;
  isTouchDevice: boolean;
  touchFocus: boolean;
  toasts: PickupToast[];
  onOpenHangar: () => void;
  onOpenBazaar?: () => void;
  onAdvanceBazaarWave?: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleTouchFocus: () => void;
  onFinishBossLootEarly: () => void;
  showTutorial?: boolean;
  onSkipTutorial?: () => void;
  showDefenseTutorial?: boolean;
  onSkipDefenseTutorial?: () => void;
  showBulletVisibilityTip?: boolean;
  onDismissBulletVisibilityTip?: () => void;
  activeChatter: ActiveRadioDisplay | null;
  onDismissChatter: () => void;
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
  touchFocus,
  toasts,
  onOpenHangar,
  onOpenBazaar,
  onAdvanceBazaarWave,
  onTogglePause,
  onToggleMute,
  onToggleTouchFocus,
  onFinishBossLootEarly,
  showTutorial = false,
  onSkipTutorial,
  showDefenseTutorial = false,
  onSkipDefenseTutorial,
  showBulletVisibilityTip = false,
  onDismissBulletVisibilityTip,
  activeChatter,
  onDismissChatter,
}: HudOverlayProps) {

  const hpPct = hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 0;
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

  const weaponMeta = RARITY_META[weapon.rarity];

  const showTutorialBanner =
    showTutorial && hud.stageId === 'act1-1' && !hud.boss && hud.bossLootWindowSec <= 0;

  const showDefenseTutorialBanner =
    !showTutorialBanner &&
    showDefenseTutorial &&
    !hud.boss &&
    hud.bossLootWindowSec <= 0;

  const showBulletVisibilityBanner =
    !showTutorialBanner &&
    !showDefenseTutorialBanner &&
    showBulletVisibilityTip &&
    !hud.boss &&
    hud.bossLootWindowSec <= 0;

  const hangarHighlightAccent: 'sky' | 'emerald' | 'cyan' | null =
    showTutorialBanner && hud.lootCollectedCount > 0
      ? 'sky'
      : showDefenseTutorialBanner &&
          !(hud.stageId === 'act1-2' && hud.lootCollectedCount === 0)
        ? 'emerald'
        : showBulletVisibilityBanner
          ? 'cyan'
          : null;

  const tutorialStepText =
    hud.lootCollectedCount > 0
      ? isTouchDevice
        ? 'Combo drops collected! Tap Hangar to chain Rivet Bolt → On-Kill → Arc Spark.'
        : 'Combo drops collected! Press Tab (or click Hangar) to chain Rivet Bolt → On-Kill → Arc Spark.'
      : hud.dropsOnField > 0
        ? 'Starter combo crates in the sky! Fly directly over both glowing crates to scoop them.'
        : isTouchDevice
          ? 'Drag to fly & hold auto-fire. Down scouts to trigger your first combo drops.'
          : 'Fly with WASD / Arrows & aim with cursor (or press Q for Auto-Aim). Down scouts for your first combo drops.';

  const defenseTutorialStepText =
    hud.stageId === 'act1-2' && hud.lootCollectedCount === 0
      ? hud.dropsOnField > 0
        ? 'Starter Power Cubes dropped! Fly over both glowing emerald cubes to scoop them.'
        : 'Down scouts on Stage 1-2 to drop your starter Power Cube pair.'
      : isTouchDevice
        ? 'Power Cubes ready! Tap Hangar → Defense and slot Bulkhead Core in the center with Riveted Seam beside it.'
        : 'Power Cubes ready! Press Tab → Defense and slot Bulkhead Core in the center with Riveted Seam beside it.';

  const hasEncounterStrip = Boolean(
    hud.boss ||
      hud.awaitingBazaarWaveAdvance ||
      (!hud.boss && hud.waveModifier && hud.bossLootWindowSec <= 0) ||
      hud.bossLootWindowSec > 0 ||
      (hud.waveBannerText && hud.bossLootWindowSec <= 0 && !hud.boss) ||
      showTutorialBanner ||
      showDefenseTutorialBanner ||
      showBulletVisibilityBanner
  );

  const encounterStrip = (
    <>
      {hud.boss && (
        <div
          className={`w-full bg-[#151A24]/92 border rounded-lg px-3 sm:px-4 py-2 ${
            hud.boss.isMiniboss ? 'border-amber-400/60' : 'border-rose-500/55'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs mb-1">
            <span className="font-display font-semibold text-[#F4EFE6] truncate">
              {hud.boss.isMiniboss ? 'Miniboss · ' : ''}
              {hud.boss.name}
            </span>
            <span
              className={`font-mono-tabular shrink-0 ${
                hud.boss.isMiniboss ? 'text-amber-300' : 'text-rose-300'
              }`}
            >
              Lv {hud.boss.level}
              {!hud.boss.isMiniboss ? ` · P${hud.boss.phase}/3` : ''} ·{' '}
              {Math.ceil((hud.boss.hp / hud.boss.maxHp) * 100)}%
            </span>
          </div>
          <div className="w-full h-2 sm:h-2.5 rounded-xs bg-[#26202C] overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                hud.boss.isMiniboss
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                  : 'bg-gradient-to-r from-rose-600 to-amber-400'
              }`}
              style={{
                width: `${Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {!hud.boss && hud.waveModifier && hud.bossLootWindowSec <= 0 && (
        <div
          className="w-full bg-[#111622]/90 border rounded-lg px-3 sm:px-3.5 py-2"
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
        <div className="pointer-events-auto mt-1.5 w-full bg-[#111622]/94 border border-sky-400/55 rounded-lg px-3 py-2 flex items-center justify-between gap-2.5 shadow-lg shadow-black/45">
          <div className="min-w-0">
            <div className="text-[10px] font-mono-tabular font-semibold uppercase tracking-wide text-sky-300">
              Flight Briefing · Step{' '}
              {hud.lootCollectedCount > 0 ? '3/3' : hud.dropsOnField > 0 ? '2/3' : '1/3'}
            </div>
            <div className="text-[11px] sm:text-xs text-[#F4EFE6] leading-snug mt-0.5">
              {tutorialStepText}
            </div>
          </div>
          {onSkipTutorial && (
            <button
              type="button"
              onClick={onSkipTutorial}
              className="shrink-0 px-2.5 py-1.5 rounded-md bg-[#1B2435] hover:bg-[#26324A] border border-[#334155] text-[11px] font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Skip Tutorial
            </button>
          )}
        </div>
      )}

      {showDefenseTutorialBanner && (
        <div className="pointer-events-auto mt-1.5 w-full bg-[#111622]/94 border border-emerald-400/55 rounded-lg px-3 py-2 flex items-center justify-between gap-2.5 shadow-lg shadow-black/45">
          <div className="min-w-0">
            <div className="text-[10px] font-mono-tabular font-semibold uppercase tracking-wide text-emerald-300">
              Defense Bay Briefing
            </div>
            <div className="text-[11px] sm:text-xs text-[#F4EFE6] leading-snug mt-0.5">
              {defenseTutorialStepText}
            </div>
          </div>
          {onSkipDefenseTutorial && (
            <button
              type="button"
              onClick={onSkipDefenseTutorial}
              className="shrink-0 px-2.5 py-1.5 rounded-md bg-[#1B2435] hover:bg-[#26324A] border border-[#334155] text-[11px] font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Skip
            </button>
          )}
        </div>
      )}

      {showBulletVisibilityBanner && (
        <div className="pointer-events-auto mt-1.5 w-full bg-[#0E1924]/95 border border-cyan-400/65 rounded-lg px-3 py-2 flex items-center justify-between gap-2.5 shadow-lg shadow-black/50">
          <div className="min-w-0">
            <div className="text-[10px] font-mono-tabular font-semibold uppercase tracking-wide text-cyan-300">
              Visual Clarity Tip · Dense Volley
            </div>
            <div className="text-[11px] sm:text-xs text-[#F4EFE6] leading-snug mt-0.5">
              Lots of friendly shots in the sky! Lower <strong className="text-cyan-200">Bullet Opacity</strong> in Hangar so enemy fire stays crisp.
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenHangar}
              className="px-2.5 py-1.5 rounded-md bg-cyan-400 hover:bg-cyan-300 text-[#07131E] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Adjust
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

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-1.5 sm:p-2.5 select-none">
      {/* TOP STACK: Row 1 (Compact Defense Left · Desktop Center · Actions Right) + Row 2 (Mobile Encounter Bar) */}
      <div className="flex flex-col">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          {/* Top-Left Cluster: Ultra-compact translucent edge-hugging status bar */}
          <div className="bg-[#0B101B]/66 backdrop-blur-[2px] border border-[#D4A048]/25 rounded-md px-2 py-1.5 w-[172px] sm:w-[214px]">
            {/* Line 1: Stage Code · Lv · Wave · Hostiles */}
            <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular leading-none mb-1">
              <span className="text-[#F4EFE6] font-semibold truncate">
                {hud.stageLabel.split(' ')[0]} · Lv{hud.waveEnemyLevel}
              </span>
              <span className="text-[#CBD5E1] shrink-0">
                W{hud.wave}/{hud.totalWaves} · {hud.enemiesRemaining}
              </span>
            </div>

            {/* Inline Energy Shield Bar (when Max ES > 0) */}
            {hud.maxShield > 0 && (
              <div className="relative w-full h-3 sm:h-3.5 rounded-xs bg-[#132133]/85 overflow-hidden mb-1">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hud.shieldRecharging
                      ? 'bg-gradient-to-r from-sky-500/90 to-cyan-300/90'
                      : 'bg-sky-500/85'
                  }`}
                  style={{ width: `${esPct}%` }}
                />
                <div className="absolute inset-0 px-1.5 flex items-center justify-between text-[9px] sm:text-[10px] font-mono-tabular font-semibold leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                  <span className="text-sky-100">
                    ES{hud.shieldRecharging ? ' ↑' : ''}
                  </span>
                  <span className="text-[#F8FAFC]">
                    {hud.shield}/{hud.maxShield}
                  </span>
                </div>
              </div>
            )}

            {/* Inline Hull HP Bar */}
            <div className="relative w-full h-3.5 sm:h-4 rounded-xs bg-[#261B26]/85 overflow-hidden mb-1">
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
              <div className="absolute inset-0 px-1.5 flex items-center justify-between text-[9px] sm:text-[10px] font-mono-tabular font-semibold leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                <span className="text-[#F8FAFC]">HULL</span>
                <span className={hullStateColor}>
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
            </div>

            {/* Micro Footer: ARM / EVA / Cooldowns + Score on 1 compact line */}
            <div className="flex items-center justify-between gap-1.5 text-[9.5px] font-mono-tabular leading-none">
              <div className="flex items-center gap-1.5 truncate text-[#9AA5B8]">
                {hud.armor > 0 && (
                  <span className="text-amber-300">A {hud.armorLightMitPct}%</span>
                )}
                {hud.evasion > 0 && (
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
                {hud.armor === 0 && hud.evasion === 0 && (
                  <span className="truncate">{hud.stageLabel.split(' ').slice(1).join(' ')}</span>
                )}
              </div>
              <span className="text-[#F5B041] shrink-0">{hud.score.toLocaleString()}</span>
            </div>
          </div>

          {/* Desktop Top-Center: Boss/Miniboss Bar OR Active Wave Modifier OR Wave Banner */}
          <div className="hidden sm:flex flex-1 flex-col items-center max-w-[440px] min-w-0">
            {encounterStrip}
          </div>

          {/* Top-Right Interactive Actions (>= 44x44px hitboxes on mobile, compact on desktop) */}
          <div className="pointer-events-auto relative flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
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
                  className={`pointer-events-none absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded text-[8.5px] font-mono-tabular font-bold uppercase tracking-wide shadow animate-pulse ${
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

        {/* Mobile Row 2: Full-width Boss/Miniboss Bar / Wave Modifier / Wave Banner */}
        {hasEncounterStrip && (
          <div className="sm:hidden mt-1.5 w-full flex flex-col items-center gap-1">
            {encounterStrip}
          </div>
        )}
      </div>

      {/* BOTTOM BAR: Compact Weapon Chain Strip (Left) & Toasts / Radio Chatter / Pending Spoils (Right) */}
      <div className="relative flex items-end justify-between gap-2">
        {/* Bottom-Left: Weapon Chain Strip (md+) & Quiet Mobile Status Strip (<md) */}
        <div className="min-w-0">
          {/* Desktop/Tablet Compact Weapon Chain Strip */}
          <div className="hidden md:block bg-[#0B101B]/66 backdrop-blur-[2px] border border-[#D4A048]/25 rounded-md px-2.5 py-1.5 max-w-[490px]">
            <div className="flex items-center justify-between gap-2.5 mb-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <WeaponIcon archetypeId={weapon.archetypeId} size={18} />
                <span className={`text-[11px] font-semibold truncate ${weaponMeta.textClass}`}>
                  {weapon.name}
                </span>
                <ItemLevelBadge level={weapon.itemLevel} size="xs" />
                <span aria-hidden="true" className="text-[#64748B] text-[10px]">·</span>
                <span className="text-[10px] font-mono-tabular text-[#9AA5B8] shrink-0">
                  {(1 / castPlan.fireInterval).toFixed(1)}/s
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular text-[#9AA5B8] shrink-0">
                {hud.webSlowed && (
                  <span className="text-purple-300 font-semibold">WEBBED</span>
                )}
                {autoAimEnabled && (
                  <span className="text-[#F5B041] font-semibold">AUTO</span>
                )}
                {hud.focusActive && (
                  <span className="text-sky-300 font-semibold">FOCUS</span>
                )}
                <span>{hud.activePlayerBullets} shots</span>
                {hud.overchargeEvents > 0 && (
                  <span className="text-emerald-300">OC×{hud.overchargeEvents}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1">
              {Array.from({ length: weapon.totalSlots }).map((_, idx) => {
                const locked = weapon.lockedSlots[idx];
                const mod = locked ?? openSlots[idx] ?? null;
                const depth = castPlan.slotDepths[idx] ?? 0;
                const isActiveBlock =
                  castPlan.slotBlockIndex[idx] === hud.activeBlockIndex && mod !== null;

                return (
                  <div
                    key={idx}
                    title={mod ? `${mod.name} (iLvl ${mod.itemLevel})` : `Empty slot #${idx + 1}`}
                    className={`relative flex flex-col items-center justify-center w-10 h-10 rounded border text-[9px] font-mono-tabular transition-colors ${
                      mod
                        ? isActiveBlock
                          ? 'bg-[#D4A048]/25 border-[#F5B041] text-[#FFFBEB]'
                          : depth > 0
                            ? 'bg-sky-950/55 border-sky-400/50 text-sky-200'
                            : 'bg-[#1A2130]/85 border-[#475569]/80 text-[#E2E8F0]'
                        : 'bg-[#0F141F]/65 border-[#283142]/80 text-[#475569]'
                    }`}
                  >
                    {mod ? (
                      <>
                        <ModuleIcon module={mod} size={18} framed={false} />
                        <div className="flex items-center gap-0.5 leading-none mt-0.5">
                          <span className="font-semibold text-[8px]">
                            {mod.shortCode}
                          </span>
                          {depth > 0 && (
                            <span className="text-[7px] text-sky-300">T{depth}</span>
                          )}
                        </div>
                      </>
                    ) : (
                      <span className="font-semibold">—</span>
                    )}
                    {locked && (
                      <Lock className="w-2 h-2 text-[#D4A048] absolute top-0.5 right-0.5" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Left-Zone Quiet Status Strip */}
          <div className="md:hidden absolute left-0 bottom-0 flex items-center gap-1.5 text-[10px] font-mono-tabular text-[#CBD5E1]/90 bg-[#0B101B]/68 border border-[#333A48]/70 rounded-md px-2 py-1">
            <ItemLevelBadge level={weapon.itemLevel} size="xs" />
            <span aria-hidden="true" className="text-[#64748B]">·</span>
            <span>Drops {hud.lootCollectedCount}</span>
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

        {/* Bottom-Right: Pickup Toasts + Radio Chatter + Pending Spoils Counter / Touch Focus */}
        <div
          className={`flex flex-col items-end gap-1.5 ml-auto min-w-0 max-w-[calc(100vw-16px)] sm:max-w-[412px] ${
            !isTouchDevice ? 'max-md:pb-8' : ''
          }`}
        >
          {toasts.slice(-2).map((t) => {
            const meta = RARITY_META[t.rarity];
            return (
              <div
                key={t.id}
                className="max-w-[300px] bg-[#0B101B]/85 border border-[#D4A048]/30 rounded-md px-2 py-1 text-[10.5px] sm:text-[11px] flex items-center gap-1.5"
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
                          : 'Module'}
                </span>
                {t.itemLevel !== undefined && (
                  <ItemLevelBadge level={t.itemLevel} size="xs" />
                )}
                <span aria-hidden="true" className="text-[#64748B]">·</span>
                <span className="text-[#F4EFE6] truncate max-w-[140px] sm:max-w-none">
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

          <div className="flex items-center gap-2">
            {/* Desktop Drops Counter */}
            <div className="hidden md:flex bg-[#0B101B]/66 backdrop-blur-[2px] border border-[#333A48]/80 rounded-md px-2.5 py-1 text-[10px] font-mono-tabular text-[#CBD5E1] items-center gap-1.5">
              <span>
                Drops{' '}
                <strong className="text-[#F4EFE6]">{hud.lootCollectedCount}</strong>
              </span>
              {hud.dropsOnField > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#64748B]">·</span>
                  <span className="text-amber-300 font-semibold">
                    {hud.dropsOnField} in sky
                  </span>
                </>
              )}
            </div>

            {/* Touch-First Focus Dodge Toggle (>= 52x52px thumb target) */}
            {isTouchDevice && (
              <button
                type="button"
                onClick={onToggleTouchFocus}
                aria-pressed={touchFocus}
                className={`pointer-events-auto min-h-[52px] min-w-[92px] px-3.5 py-2 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-lg shadow-black/40 ${
                  touchFocus
                    ? 'bg-sky-500/90 border-sky-200 text-[#0B111E]'
                    : 'bg-[#151A24]/90 border-[#D4A048]/55 text-[#F4EFE6]'
                }`}
              >
                <Crosshair className="w-4 h-4 shrink-0" />
                <span>{touchFocus ? 'Focus On' : 'Focus'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
