import { AlertTriangle, ArrowRight, Sparkles } from 'lucide-react';
import { useState, type ReactNode, type RefObject } from 'react';
import {
  type CraftOrbMeta,
  type CraftValidation,
  type CubeCraftProjection,
  type ModuleCraftProjection,
  getWeaponMaxSlotCap,
} from '../../../game/craftOrbs';
import type { CompiledDefenseProfile, CraftOrbId, CubeSynergyId } from '../../../game/types';
import { CraftOrbIcon } from '../../CraftOrbIcon';
import { ItemRarityBadge } from '../../ItemRarityBadge';
import { ForgeSparkBurst, getForgeSparkPalette } from '../ForgeSparkBurst';
import { HANGAR_ASSETS, WORKSHOP_RARITY_TEXT } from '../hangarAssets';
import {
  formatGridCellLabel,
  formatSignedDelta,
  type ResolvedForgeTarget,
} from './forgeTypes';

export interface GyroOptionPreview {
  id: CubeSynergyId | null;
  name: string;
  conditionText: string;
  bonusText: string;
  isCurrent: boolean;
  projectedPrimary: number;
  wouldBeActive?: boolean;
}

interface ForgePreviewProps {
  anvilSectionRef: RefObject<HTMLElement | null>;
  forgeFlash: boolean;
  forgeStrike: { id: number; orbId: CraftOrbId };
  selectedOrbId: CraftOrbId;
  selectedMeta: CraftOrbMeta;
  selectedOrbCount: number;
  resolvedTarget: ResolvedForgeTarget | null;
  currentValidation: CraftValidation | null;
  moduleProjection: ModuleCraftProjection | null;
  cubeProjection: CubeCraftProjection | null;
  gyroOptionPreviews: GyroOptionPreview[] | null;
  selectedSynergyChoice: CubeSynergyId | null;
  setSelectedSynergyChoice: (id: CubeSynergyId | null) => void;
  defenseProfile: CompiledDefenseProfile;
  gridCols: number;
  /** Tool-specific step UI (Calibrator Hold, Graft donor & affixes, Infusion donor). */
  toolPanel?: ReactNode;
  /** Custom After card body for tools whose result isn't a plain projection. */
  afterContent?: ReactNode;
  rivetReclaim: boolean;
  confirmingDestructive: boolean;
  confirmMessage: string;
  confirmLabel: string;
  onCancelConfirm: () => void;
  strikeLabel: string;
  canExecuteForge: boolean;
  executeForge: () => void;
  readOnly: boolean;
}

/** Right column of the Forge: the painted anvil, Before → After preview and the strike button. */
export function ForgePreview({
  anvilSectionRef,
  forgeFlash,
  forgeStrike,
  selectedOrbId,
  selectedMeta,
  selectedOrbCount,
  resolvedTarget,
  currentValidation,
  moduleProjection,
  cubeProjection,
  gyroOptionPreviews,
  selectedSynergyChoice,
  setSelectedSynergyChoice,
  defenseProfile,
  gridCols,
  toolPanel,
  afterContent,
  rivetReclaim,
  confirmingDestructive,
  confirmMessage,
  confirmLabel,
  onCancelConfirm,
  strikeLabel,
  canExecuteForge,
  executeForge,
  readOnly,
}: ForgePreviewProps) {
  const [anvilImgFailed, setAnvilImgFailed] = useState(false);
  return (
        <section
          ref={anvilSectionRef}
          className={`lg:col-span-6 scroll-mt-2 relative rounded-2xl bg-[#120C08] border overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.72)] transition-colors duration-200 flex flex-col justify-between min-h-[380px] ${
            forgeFlash ? 'border-[#FDE047] forge-anvil-recoil' : 'border-[#B6853D]/65'
          }`}
        >
          {/* Full-Bleed Painted Dieselpunk Forge Hearth & Riveted Brass Anvil */}
          {!anvilImgFailed && (
            <img
              src={HANGAR_ASSETS.forgeAnvil}
              alt="Dieselpunk brass anvil beside a glowing coal furnace hearth and hanging aviation workshop tools"
              referrerPolicy="no-referrer"
              onError={() => setAnvilImgFailed(true)}
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-88"
            />
          )}
          {/* Warm furnace glow breathing on left hearth */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hangar-lamp-breath"
            style={{
              background:
                'radial-gradient(ellipse at 18% 55%, rgba(251, 146, 60, 0.24), transparent 52%)',
            }}
          />
          {/* Subtle top/bottom vignette keeping the coal hearth & brass anvil unmistakably visible */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0D0907]/82 via-[#120D09]/34 to-[#0B0A0C]/94"
          />

          {/* Compositor-only hammer impact flash, shockwave ring & orb-tinted ember sparks */}
          <ForgeSparkBurst
            strikeId={forgeStrike.id}
            palette={getForgeSparkPalette(forgeStrike.orbId)}
          />

          <div className="relative z-10 p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              2. Brass Anvil Forge
            </h3>
            <span className="text-xs font-mono-tabular text-[#F5C563] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {selectedMeta.name} · ×{selectedOrbCount}
            </span>
          </div>

          {!resolvedTarget ? (
            <div className="my-auto py-10 px-4 text-center space-y-3">
              <div className="flex justify-center">
                <div className="w-16 h-16 rounded-full wh-socket-well border-2 border-[#D4A048]/80 flex items-center justify-center shadow-[0_0_24px_rgba(245,176,65,0.32)]">
                  <CraftOrbIcon orbId={selectedOrbId} className="w-10 h-10" />
                </div>
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <div className={`font-display text-base font-bold drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${selectedMeta.textClass}`}>
                  {selectedMeta.name}
                </div>
                <div className="text-sm font-semibold text-[#FAF2E2] leading-snug drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                  {selectedMeta.shortRule}
                </div>
                <div className="text-[11px] font-mono-tabular text-[#DFD2BA] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  Targets: {selectedMeta.scopeLabel} · Pick an item on the left to set it on the anvil
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* GYRO-ALIGNER DETERMINISTIC TRAIT SELECTOR */}
              {selectedOrbId === 'tune_cube_synergy' && gyroOptionPreviews && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-teal-300">
                    Choose Target Trait
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {gyroOptionPreviews.map((opt) => {
                      const picked = selectedSynergyChoice === opt.id;
                      const key = opt.id ?? 'plain';
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={opt.isCurrent}
                          onClick={() => setSelectedSynergyChoice(opt.id)}
                          className={`text-left p-2.5 rounded-lg border transition-colors min-h-[64px] ${
                            opt.isCurrent
                              ? 'bg-[#111622] border-[#253044] opacity-55 cursor-not-allowed'
                              : picked
                                ? 'bg-teal-950/50 border-teal-400 ring-1 ring-teal-400/60 cursor-pointer'
                                : 'bg-[#141A26] border-[#2A354A] hover:border-teal-400/60 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-[#F4EFE6] truncate">
                              {opt.name}
                            </span>
                            {opt.isCurrent ? (
                              <span className="text-[10px] font-mono-tabular text-[#9AA5B8] shrink-0">
                                Current
                              </span>
                            ) : opt.wouldBeActive !== undefined ? (
                              <span
                                className={`text-[10px] font-mono-tabular font-semibold shrink-0 ${
                                  opt.wouldBeActive ? 'text-emerald-300' : 'text-amber-300'
                                }`}
                              >
                                {opt.wouldBeActive ? 'Active Here' : 'Inactive Here'}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] text-[#9AA5B8] mt-0.5 leading-snug">
                            {opt.conditionText} ·{' '}
                            <span className="text-teal-200">{opt.bonusText}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {toolPanel}

              {/* BEFORE -> AFTER SIDE-BY-SIDE CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2 items-stretch">
                {/* BEFORE CARD */}
                <div className="rounded-lg bg-[#110D0A]/84 border border-[#7E5D33]/45 p-3 space-y-1.5 backdrop-blur-[1px]">
                  <div className="text-[11px] font-semibold text-[#9AA5B8]">Before</div>

                  {resolvedTarget.kind === 'weapon' && (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.weapon.rarity]}`}>
                          {resolvedTarget.weapon.name}
                        </span>
                        <ItemRarityBadge rarity={resolvedTarget.weapon.rarity} size="xs" />
                      </div>
                      <div className="text-[11px] text-[#CBD5E1] font-mono-tabular">
                        {resolvedTarget.weapon.totalSlots}/{getWeaponMaxSlotCap(resolvedTarget.weapon)} Slots
                        {resolvedTarget.weapon.socketPunched ? ' · Punched 1/1' : ''} · Lv {resolvedTarget.weapon.itemLevel}
                      </div>
                      {resolvedTarget.weapon.specialtyName && (
                        <div className="text-[11px] text-[#9AA5B8]">
                          {resolvedTarget.weapon.specialtyName}
                        </div>
                      )}
                    </>
                  )}

                  {resolvedTarget.kind === 'locked_slot' && (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.mod.rarity]}`}>
                          {resolvedTarget.mod.name}
                        </span>
                        <ItemRarityBadge rarity={resolvedTarget.mod.rarity} size="xs" />
                      </div>
                      <div className="text-[11px] text-[#CBD5E1] font-mono-tabular">
                        Slot #{resolvedTarget.slotIndex + 1} · Riveted · Lv {resolvedTarget.mod.itemLevel}
                      </div>
                      <div className="text-[11px] text-[#9AA5B8] leading-snug">
                        {resolvedTarget.mod.summary}
                      </div>
                    </>
                  )}

                  {(resolvedTarget.kind === 'open_slot' ||
                    resolvedTarget.kind === 'cargo_module') && (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.mod.rarity]}`}>
                        {resolvedTarget.mod.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#CBD5E1] font-mono-tabular">
                        <ItemRarityBadge rarity={resolvedTarget.mod.rarity} size="xs" />
                        <span>Lv {resolvedTarget.mod.itemLevel}</span>
                      </div>
                      <div className="text-[11px] text-[#9AA5B8] leading-snug">
                        {resolvedTarget.mod.summary}
                      </div>
                      {resolvedTarget.mod.affixLabel && (
                        <div className="text-[11px] text-amber-200/90 leading-snug">
                          {resolvedTarget.mod.affixLabel}
                        </div>
                      )}
                    </>
                  )}

                  {(resolvedTarget.kind === 'grid_cube' ||
                    resolvedTarget.kind === 'cargo_cube') && (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.cube.rarity]}`}>
                        {resolvedTarget.cube.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#CBD5E1] font-mono-tabular">
                        <ItemRarityBadge rarity={resolvedTarget.cube.rarity} size="xs" />
                        <span>Lv {resolvedTarget.cube.itemLevel}</span>
                      </div>
                      <div className="text-[11px] text-[#F4EFE6] font-mono-tabular">
                        {resolvedTarget.cube.summary}
                      </div>
                      <div className="text-[11px] text-[#9AA5B8] leading-snug">
                        {resolvedTarget.cube.synergy
                          ? `${resolvedTarget.cube.synergy.name} (${resolvedTarget.cube.synergy.shortHint})`
                          : 'Plain High-Output (+25%)'}
                      </div>
                      {resolvedTarget.cube.affixLabel && (
                        <div className="text-[11px] text-amber-200/90 leading-snug">
                          {resolvedTarget.cube.affixLabel}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* DIRECTIONAL ARROW */}
                <div className="flex items-center justify-center py-0.5 sm:py-0">
                  <ArrowRight className="w-4 h-4 text-[#D4A048] rotate-90 sm:rotate-0" />
                </div>

                {/* AFTER CARD */}
                <div
                  className={`rounded-lg border p-3 space-y-1.5 backdrop-blur-[1px] ${
                    currentValidation?.valid
                      ? 'bg-[#18120B]/88 border-[#D4A048]/65'
                      : 'bg-[#110D0A]/82 border-[#4A3822]/45 opacity-75'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-[#FDE047]">After</div>

                  {!currentValidation?.valid ? (
                    <div className="text-xs text-rose-300 leading-snug">
                      {currentValidation?.reason ?? 'Not eligible for this tool.'}
                    </div>
                  ) : afterContent ? (
                    afterContent
                  ) : resolvedTarget.kind === 'weapon' ? (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.weapon.rarity]}`}>
                        {resolvedTarget.weapon.name}
                      </div>
                      <div className="text-[11px] text-emerald-300 font-mono-tabular font-semibold">
                        {resolvedTarget.weapon.totalSlots + 1} Slots (+1 Open)
                      </div>
                      <div className="text-[11px] text-[#9AA5B8]">
                        Adds a trailing open ordnance slot
                      </div>
                    </>
                  ) : resolvedTarget.kind === 'locked_slot' ? (
                    <>
                      <div className="text-xs font-semibold text-orange-200">
                        Empty Open Slot #{resolvedTarget.slotIndex + 1}
                      </div>
                      <div className="text-[11px] text-rose-300 leading-snug">
                        {rivetReclaim
                          ? 'Riveted module returns to Cargo intact (Rivet Reclaim)'
                          : 'Riveted module is permanently stripped and destroyed'}
                      </div>
                    </>
                  ) : (resolvedTarget.kind === 'open_slot' ||
                      resolvedTarget.kind === 'cargo_module') &&
                    selectedOrbId === 'reroll_mod' ? (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.mod.rarity]}`}>
                        {resolvedTarget.mod.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#CBD5E1] font-mono-tabular">
                        <ItemRarityBadge rarity={resolvedTarget.mod.rarity} size="xs" />
                        <span>Lv {resolvedTarget.mod.itemLevel}</span>
                      </div>
                      <div className="text-[11px] text-amber-200 leading-snug">
                        Fresh rolled bonus affixes (preserves Rarity, iLvl & Lock)
                      </div>
                    </>
                  ) : moduleProjection ? (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[moduleProjection.nextRarity]}`}>
                        {moduleProjection.basePreview.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-emerald-300 font-mono-tabular font-semibold">
                        <ItemRarityBadge rarity={moduleProjection.nextRarity} size="xs" />
                        <span>Lv {moduleProjection.nextItemLevel}</span>
                      </div>
                      <div className="text-[11px] text-[#F4EFE6] leading-snug">
                        {moduleProjection.basePreview.summary}
                      </div>
                      {moduleProjection.keptAffixes.length > 0 && (
                        <div className="text-[11px] text-amber-200/90 leading-snug">
                          {moduleProjection.basePreview.affixLabel}
                        </div>
                      )}
                      <div className="text-[11px] text-[#E6C792] leading-snug">
                        {moduleProjection.affixNote}
                      </div>
                    </>
                  ) : cubeProjection ? (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[cubeProjection.nextRarity]}`}>
                        {cubeProjection.projectedCube.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-emerald-300 font-mono-tabular font-semibold">
                        <ItemRarityBadge rarity={cubeProjection.nextRarity} size="xs" />
                        <span>Lv {cubeProjection.nextItemLevel}</span>
                      </div>
                      <div className="text-[11px] text-[#F4EFE6] font-mono-tabular">
                        {cubeProjection.projectedCube.summary}
                        {resolvedTarget.kind === 'grid_cube' ||
                        resolvedTarget.kind === 'cargo_cube'
                          ? (() => {
                              const d = formatSignedDelta(
                                resolvedTarget.cube.primaryValue,
                                cubeProjection.nextPrimaryValue
                              );
                              return d ? (
                                <span
                                  className={`ml-1.5 font-semibold ${
                                    d.startsWith('+') ? 'text-emerald-300' : 'text-amber-300'
                                  }`}
                                >
                                  ({d})
                                </span>
                              ) : null;
                            })()
                          : null}
                      </div>
                      <div className="text-[11px] text-amber-200 leading-snug">
                        {cubeProjection.nextSynergy
                          ? `${cubeProjection.nextSynergy.name} (${cubeProjection.nextSynergy.bonusText})`
                          : 'Plain High-Output (+25% Base Stat)'}
                      </div>
                      {cubeProjection.projectedCube.affixLabel && selectedOrbId === 'upgrade_mod' && (
                        <div className="text-[11px] text-amber-200/90 leading-snug">
                          {cubeProjection.projectedCube.affixLabel}
                        </div>
                      )}
                      <div className="text-[11px] text-[#9AA5B8] leading-snug">
                        {cubeProjection.affixNote}
                      </div>
                    </>
                  ) : null}
                </div>
              </div>

              {/* LIVE DEFENSE GRID IMPACT PREVIEW (FOR EQUIPPED GRID CUBES) */}
              {resolvedTarget.kind === 'grid_cube' &&
                cubeProjection?.projectedGridProfile &&
                currentValidation?.valid && (
                  <div className="rounded-lg bg-[#140F0B]/88 border border-[#B6853D]/45 px-3 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#F6D58B]">
                        Live {formatGridCellLabel(resolvedTarget.cellIndex, gridCols)} Impact
                      </span>
                      {cubeProjection.nextSynergy ? (
                        <span
                          className={`font-mono-tabular font-semibold ${
                            cubeProjection.projectedSynergyActive
                              ? 'text-emerald-300'
                              : 'text-amber-300'
                          }`}
                        >
                          {cubeProjection.projectedSynergyActive
                            ? 'Synergy Active'
                            : `Inactive — needs ${cubeProjection.nextSynergy.conditionText}`}
                        </span>
                      ) : (
                        <span className="font-mono-tabular text-[#CBD5E1]">
                          Always Active (+25%)
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-tabular">
                      {(
                        [
                          ['ARM', defenseProfile.armor, cubeProjection.projectedGridProfile.armor],
                          ['EVA', defenseProfile.evasion, cubeProjection.projectedGridProfile.evasion],
                          ['SHD', defenseProfile.maxShield, cubeProjection.projectedGridProfile.maxShield],
                          ['HUL', defenseProfile.maxHull, cubeProjection.projectedGridProfile.maxHull],
                        ] as Array<[string, number, number]>
                      ).map(([label, before, after]) => {
                        const delta = formatSignedDelta(before, after);
                        return (
                          <div key={label} className="text-[#CBD5E1]">
                            <span className="text-[#9AA5B8] mr-1">{label}</span>
                            <span className="text-[#F4EFE6] font-semibold">{after}</span>
                            {delta && (
                              <span
                                className={`ml-1 ${
                                  delta.startsWith('+') ? 'text-emerald-300' : 'text-rose-300'
                                }`}
                              >
                                {delta}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* DESTRUCTIVE / PERMANENT TWO-STEP CONFIRMATION */}
              {confirmingDestructive ? (
                <div className="rounded-lg bg-rose-950/50 border border-rose-400/70 p-3 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs text-rose-100 leading-snug">
                    <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    <span>{confirmMessage}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={executeForge}
                      className="wh-btn-crimson flex-1 min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      {confirmLabel}
                    </button>
                    <button
                      type="button"
                      onClick={onCancelConfirm}
                      className="wh-btn-steel min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!canExecuteForge}
                  onClick={executeForge}
                  className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    canExecuteForge
                      ? 'wh-btn-brass cursor-pointer'
                      : 'bg-[#1A1A20]/90 text-[#736D65] border border-[#35302B] cursor-not-allowed'
                  }`}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {readOnly
                      ? 'Forge Locked in Flight'
                      : selectedOrbCount <= 0
                        ? `No ${selectedMeta.name} Available`
                        : strikeLabel}
                  </span>
                </button>
              )}
            </div>
          )}
          </div>
        </section>
  );
}
