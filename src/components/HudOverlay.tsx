import { Crosshair, Eye, Lock, Pause, Volume2, VolumeX, Wrench } from 'lucide-react';
import { useState } from 'react';
import {
  CastPlan,
  HudSnapshot,
  ModuleItem,
  PickupToast,
  RARITY_META,
  SortieMode,
  VisualSettings,
  WeaponItem,
} from '../game/types';
import { ItemLevelBadge } from './ItemLevelBadge';
import { VisualClarityControls } from './VisualClarityControls';

interface HudOverlayProps {
  hud: HudSnapshot;
  weapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  castPlan: CastPlan;
  sortieMode: SortieMode;
  muted: boolean;
  isTouchDevice: boolean;
  touchFocus: boolean;
  toasts: PickupToast[];
  visualSettings: VisualSettings;
  onOpenHangar: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleProjectileOutlines: () => void;
  onChangePlayerOpacity: (opacity: number) => void;
  onToggleTouchFocus: () => void;
  onFinishBossLootEarly: () => void;
  showTutorial?: boolean;
  onSkipTutorial?: () => void;
}

export function HudOverlay({
  hud,
  weapon,
  openSlots,
  castPlan,
  sortieMode,
  muted,
  isTouchDevice,
  touchFocus,
  toasts,
  visualSettings,
  onOpenHangar,
  onTogglePause,
  onToggleMute,
  onToggleProjectileOutlines,
  onChangePlayerOpacity,
  onToggleTouchFocus,
  onFinishBossLootEarly,
  showTutorial = false,
  onSkipTutorial,
}: HudOverlayProps) {
  const [showVisuals, setShowVisuals] = useState(false);
  const hasCustomVisuals =
    visualSettings.projectileOutlines || visualSettings.playerProjectileOpacity < 0.99;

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

  const tutorialStepText =
    hud.lootCollectedCount > 0
      ? isTouchDevice
        ? 'Brass module collected! Tap Hangar to slot it in front of Rivet Bolt.'
        : 'Brass module collected! Press Tab (or click Hangar) to slot it in front of Rivet Bolt.'
      : hud.dropsOnField > 0
        ? 'Scripted drop in the sky! Fly directly over the glowing crate to scoop it.'
        : isTouchDevice
          ? 'Drag to fly & hold auto-fire. Down scouts to trigger your first ordnance drop.'
          : 'Fly with WASD / Arrows & aim with cursor. Down scouts to trigger your first ordnance drop.';

  const hasEncounterStrip = Boolean(
    hud.boss ||
      (!hud.boss && hud.waveModifier && hud.bossLootWindowSec <= 0) ||
      hud.bossLootWindowSec > 0 ||
      (hud.waveBannerText && hud.bossLootWindowSec <= 0 && !hud.boss) ||
      showTutorialBanner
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
              className="font-display font-semibold truncate"
              style={{ color: hud.waveModifier.accentHex }}
            >
              {hud.waveModifier.name}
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

      {hud.waveBannerText && hud.bossLootWindowSec <= 0 && !hud.boss && (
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
    </>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-5 select-none">
      {/* TOP STACK: Row 1 (Defense Left · Desktop Center · Actions Right) + Row 2 (Mobile Encounter Bar) */}
      <div className="flex flex-col">
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          {/* Top-Left Cluster: Stage + Energy Shield + Hull HP + Armor/Evasion + Wave/Score */}
          <div className="bg-[#111622]/88 border border-[#D4A048]/30 rounded-lg px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-[184px] sm:min-w-[260px]">
            <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono-tabular text-[#9AA5B8] mb-1">
              <span className="text-[#F4EFE6] font-semibold truncate max-w-[160px] sm:max-w-[190px]">
                {hud.stageLabel}
              </span>
              <span className="text-amber-300 shrink-0">Lv {hud.waveEnemyLevel}</span>
            </div>

            {/* Energy Shield Bar (shown whenever airframe has Max ES > 0) */}
            {hud.maxShield > 0 && (
              <div className="mb-1.5">
                <div className="flex items-center justify-between gap-2 mb-0.5 text-[10px] sm:text-[11px]">
                  <span className="font-medium text-sky-300">
                    Shield
                    {hud.shieldRecharging && (
                      <span className="ml-1 text-sky-200 animate-pulse">↑</span>
                    )}
                  </span>
                  <span className="font-mono-tabular font-semibold text-sky-200">
                    {hud.shield}/{hud.maxShield}
                  </span>
                </div>
                <div className="w-full h-1.5 sm:h-2 rounded-xs bg-[#182538] overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.shieldRecharging
                        ? 'bg-gradient-to-r from-sky-400 to-cyan-200'
                        : 'bg-sky-400'
                    }`}
                    style={{ width: `${esPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Continuous Scalable Hull HP Bar */}
            <div className="mb-1.5">
              <div className="flex items-center justify-between gap-2 mb-0.5 text-[10px] sm:text-[11px]">
                <span className="font-medium text-[#CBD5E1]">Hull</span>
                <span className={`font-mono-tabular font-semibold ${hullStateColor}`}>
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="w-full h-2 sm:h-2.5 rounded-xs bg-[#26202C] overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hpPct <= 25
                      ? 'bg-rose-500'
                      : hpPct <= 55
                        ? 'bg-amber-400'
                        : 'bg-gradient-to-r from-rose-600 to-amber-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* Compact Armor / Evasion / Active Relic Cooldowns Strip */}
            {(hud.armor > 0 || hud.evasion > 0 || hud.hasAegisFuse || hud.hasSilkScarf || hud.hasCoreMantle) && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono-tabular mb-1.5">
                {hud.armor > 0 && (
                  <span className="text-amber-300">ARM {hud.armorLightMitPct}%</span>
                )}
                {hud.evasion > 0 && (
                  <span className="text-emerald-300">EVA {hud.evadePct}%</span>
                )}
                {hud.hasAegisFuse && (
                  <span className={hud.aegisCooldownSec <= 0 ? 'text-sky-300' : 'text-[#64748B]'}>
                    {hud.aegisCooldownSec <= 0 ? 'AEGIS' : `AEGIS ${Math.ceil(hud.aegisCooldownSec)}s`}
                  </span>
                )}
                {hud.hasSilkScarf && (
                  <span className={hud.scarfCooldownSec <= 0 ? 'text-emerald-300' : 'text-[#64748B]'}>
                    {hud.scarfCooldownSec <= 0 ? 'SCARF' : `SCARF ${Math.ceil(hud.scarfCooldownSec)}s`}
                  </span>
                )}
                {hud.hasCoreMantle && (
                  <span className={hud.coreMantleCooldownSec <= 0 ? 'text-orange-300' : 'text-[#64748B]'}>
                    {hud.coreMantleCooldownSec <= 0 ? 'CORE' : `CORE ${Math.ceil(hud.coreMantleCooldownSec)}s`}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-[#CBD5E1] font-mono-tabular">
              <span className="text-[#F4EFE6] font-semibold">
                W{hud.wave}/{hud.totalWaves}
              </span>
              <span aria-hidden="true" className="text-[#64748B]">·</span>
              <span className="hidden sm:inline">Hostiles {hud.enemiesRemaining}</span>
              <span className="sm:hidden">{hud.enemiesRemaining} left</span>
              <span aria-hidden="true" className="text-[#64748B]">·</span>
              <span className="text-[#F5B041]">{hud.score.toLocaleString()}</span>
            </div>
          </div>

          {/* Desktop Top-Center: Boss/Miniboss Bar OR Active Wave Modifier OR Wave Banner */}
          <div className="hidden sm:flex flex-1 flex-col items-center max-w-[480px] min-w-0">
            {encounterStrip}
          </div>

          {/* Top-Right Interactive Actions (>= 44x44px hitboxes on mobile) */}
          <div className="pointer-events-auto relative flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenHangar}
              className="min-h-[44px] sm:min-h-0 flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-lg bg-[#151A24]/92 border border-[#D4A048]/45 hover:border-[#D4A048] text-xs font-semibold text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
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
              onClick={() => setShowVisuals((prev) => !prev)}
              aria-label="Bullet outlines and opacity settings"
              aria-expanded={showVisuals}
              title="Bullet Outlines & Player Shot Opacity"
              className={`min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-[#151A24]/92 border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                showVisuals || hasCustomVisuals
                  ? 'border-emerald-400/75 text-emerald-300'
                  : 'border-[#333A48] hover:border-[#D4A048] text-[#CBD5E1] hover:text-[#F4EFE6]'
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Visuals</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-[#151A24]/92 border border-[#333A48] hover:border-[#D4A048] text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              aria-label="Pause game"
              className="flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-[#151A24]/92 border border-[#333A48] hover:border-[#D4A048] text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>

            {showVisuals && (
              <div className="absolute right-0 top-full mt-2 w-[272px] sm:w-[290px] rounded-xl bg-[#111622]/96 border border-[#D4A048]/45 shadow-2xl shadow-black/70 p-3.5 z-30">
                <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#252D3D]">
                  <span className="text-xs font-semibold text-[#F5B041]">
                    Bullet Visuals
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowVisuals(false)}
                    className="text-[11px] text-[#9AA5B8] hover:text-[#F4EFE6] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
                <VisualClarityControls
                  settings={visualSettings}
                  onToggleOutlines={onToggleProjectileOutlines}
                  onChangeOpacity={onChangePlayerOpacity}
                  compact
                  idPrefix="hud"
                />
              </div>
            )}
          </div>
        </div>

        {/* Mobile Row 2: Full-width Boss/Miniboss Bar / Wave Modifier / Wave Banner */}
        {hasEncounterStrip && (
          <div className="sm:hidden mt-1.5 w-full flex flex-col items-center gap-1">
            {encounterStrip}
          </div>
        )}
      </div>

      {/* BOTTOM BAR: Live Weapon Chain Strip (Desktop) + Touch Focus Toggle & Pending Spoils */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Full Weapon Chain Strip on desktop/tablet */}
        <div className="hidden md:block bg-[#111622]/88 border border-[#D4A048]/30 rounded-lg px-3.5 py-2.5 max-w-[580px]">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`text-xs font-semibold truncate ${weaponMeta.textClass}`}>
                {weapon.name}
              </span>
              <ItemLevelBadge level={weapon.itemLevel} />
              <span aria-hidden="true" className="text-[#64748B] text-xs">·</span>
              <span className="text-[11px] font-mono-tabular text-[#9AA5B8] shrink-0">
                {(1 / castPlan.fireInterval).toFixed(1)}/s
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-[#9AA5B8] shrink-0">
              {hud.focusActive && (
                <span className="text-sky-300 font-semibold">FOCUS</span>
              )}
              <span>{hud.activePlayerBullets} shots</span>
              {hud.overchargeEvents > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300">
                    Overcharge ×{hud.overchargeEvents}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: weapon.totalSlots }).map((_, idx) => {
              const locked = weapon.lockedSlots[idx];
              const mod = locked ?? openSlots[idx] ?? null;
              const depth = castPlan.slotDepths[idx] ?? 0;
              const isActiveBlock =
                castPlan.slotBlockIndex[idx] === hud.activeBlockIndex && mod !== null;

              return (
                <div
                  key={idx}
                  className={`relative flex flex-col items-center justify-center gap-0.5 w-12 h-11 rounded border text-[10px] font-mono-tabular transition-colors ${
                    mod
                      ? isActiveBlock
                        ? 'bg-[#D4A048]/22 border-[#F5B041] text-[#FFFBEB]'
                        : depth > 0
                          ? 'bg-sky-950/50 border-sky-400/50 text-sky-200'
                          : 'bg-[#1D2432] border-[#475569] text-[#E2E8F0]'
                      : 'bg-[#0F141F]/80 border-[#283142] text-[#475569]'
                  }`}
                >
                  <div className="flex items-center gap-0.5 leading-none">
                    <span className="font-semibold">
                      {mod ? mod.shortCode : '—'}
                    </span>
                    {depth > 0 && mod && (
                      <span className="text-[8px] text-sky-300">T{depth}</span>
                    )}
                  </div>
                  {mod && (
                    <ItemLevelBadge level={mod.itemLevel} size="xs" compactLabel />
                  )}
                  {locked && (
                    <Lock className="w-2.5 h-2.5 text-[#D4A048] absolute top-0.5 right-0.5" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile Left-Zone Quiet Status Strip */}
        <div className="md:hidden flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#CBD5E1]/90 bg-[#111622]/78 border border-[#333A48]/80 rounded-md px-2.5 py-1">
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

        {/* Bottom-Right: Pickup Toasts + Pending Spoils Counter + Touch Focus Toggle */}
        <div className="flex flex-col items-end gap-2 max-w-[320px]">
          {toasts.slice(-2).map((t) => {
            const meta = RARITY_META[t.rarity];
            return (
              <div
                key={t.id}
                className="bg-[#111622]/92 border border-[#D4A048]/35 rounded-md px-2.5 py-1.5 text-[11px] sm:text-xs flex items-center gap-1.5"
              >
                <span className={`font-semibold shrink-0 ${meta.textClass}`}>
                  {t.kind === 'weapon'
                    ? 'Weapon'
                    : t.kind === 'relic'
                      ? 'Relic'
                      : t.kind === 'cube'
                        ? 'Cube'
                        : 'Module'}
                </span>
                {t.itemLevel !== undefined && (
                  <ItemLevelBadge level={t.itemLevel} size="xs" />
                )}
                <span aria-hidden="true" className="text-[#64748B]">·</span>
                <span className="text-[#F4EFE6] truncate max-w-[150px] sm:max-w-none">
                  {t.label}
                </span>
              </div>
            );
          })}

          <div className="flex items-center gap-2">
            {/* Desktop Drops Counter */}
            <div className="hidden md:flex bg-[#111622]/85 border border-[#333A48] rounded-md px-3 py-1.5 text-[11px] font-mono-tabular text-[#CBD5E1] items-center gap-2">
              <span>
                Drops Kept{' '}
                <strong className="text-[#F4EFE6]">{hud.lootCollectedCount}</strong>
              </span>
              {hud.dropsOnField > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#64748B]">·</span>
                  <span className="text-amber-300 font-semibold">
                    {hud.dropsOnField} Unclaimed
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
