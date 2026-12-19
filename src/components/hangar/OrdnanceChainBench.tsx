import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Hammer,
  Lock,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ActBuildEvaluation } from '../../game/balanceAnalyzer';
import { MYTHIC_WEAPON_ASPECTS } from '../../game/catalog';
import {
  CRAFT_ORB_META,
  validateOrbOnLockedSlot,
  validateOrbOnOpenSlot,
} from '../../game/craftOrbs';
import { summarizeVoidDecay } from '../../game/chainCompiler';
import {
  describeBuildRating,
  describeBuildRole,
  describeCastPlan,
  resolveBarrelModules,
} from '../../game/chainReadout';
import type { BuildClearGuidance } from '../../game/farmingAdvisor';
import {
  CastPlan,
  CraftOrbId,
  ModuleItem,
  RARITY_META,
  WeaponItem,
} from '../../game/types';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemRarityBadge } from '../ItemRarityBadge';
import { GlossaryText, Term } from '../Term';
import {
  getWeaponMountStyle,
  HANGAR_ASSETS,
  MODULE_KIND_RING_STYLES,
} from './hangarAssets';
import {
  DragOrdnancePayload,
  formatModuleStatLines,
  KIND_ACCENTS,
  KIND_LABELS,
} from './moduleFormatting';
import { ModuleIcon } from './ModuleIcon';
import { WeaponIcon } from './WeaponIcon';

interface OrdnanceChainBenchProps {
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  castPlan: CastPlan;
  actEval?: ActBuildEvaluation;
  readOnly: boolean;
  isInspectingPreview?: boolean;
  previewOverflowCount?: number;
  canEquipInspected?: boolean;
  onEquipInspectedWeapon?: () => void;
  onCancelInspect?: () => void;
  selectedSlot: number | null;
  selectedCargoId: string | null;
  activeOrbId?: CraftOrbId | null;
  tutorialHighlightSlotIndex?: number | null;
  inspectedModule: ModuleItem | null;
  inspectedSlotIndex?: number | null;
  onSlotClick: (slotIndex: number) => void;
  onApplyOrbToSlot?: (slotIndex: number, isLocked: boolean) => void;
  onDropOnSlot: (targetSlot: number) => void;
  onSetDragPayload: (payload: DragOrdnancePayload) => void;
  onQuickEquipModule: (moduleId: string) => void;
  onUnequipSlot: (slotIndex: number) => void;
  onClearSelection: () => void;
  onHoverModule: (mod: ModuleItem | null, slotIndex?: number | null) => void;
  onJumpToForge?: () => void;
  clearGuidance?: BuildClearGuidance | null;
  onDisablePlayerGuidance?: () => void;
  showExtraDetails?: boolean;
}

const TIER_TEXT_CLASSES: Record<ActBuildEvaluation['tier'], string> = {
  'S+': 'text-rose-300',
  S: 'text-amber-300',
  A: 'text-emerald-300',
  B: 'text-[#D6C9B4]',
  C: 'text-slate-300',
  D: 'text-rose-400',
};

export function OrdnanceChainBench({
  equippedWeapon,
  openSlots,
  castPlan,
  actEval,
  readOnly,
  isInspectingPreview = false,
  previewOverflowCount = 0,
  canEquipInspected = false,
  onEquipInspectedWeapon,
  onCancelInspect,
  selectedSlot,
  selectedCargoId,
  activeOrbId = null,
  tutorialHighlightSlotIndex = null,
  inspectedModule,
  inspectedSlotIndex = null,
  onSlotClick,
  onApplyOrbToSlot,
  onDropOnSlot,
  onSetDragPayload,
  onQuickEquipModule,
  onUnequipSlot,
  onClearSelection,
  onHoverModule,
  onJumpToForge,
  clearGuidance = null,
  onDisablePlayerGuidance,
  showExtraDetails = false,
}: OrdnanceChainBenchProps) {
  const [mountImgFailed, setMountImgFailed] = useState(false);
  const [explainOpen, setExplainOpen] = useState(false);
  // The inspector card stays a one-line hint until the first inspection, then keeps its
  // fixed height so hovering crates below never causes layout-shift flicker.
  const [inspectorOpened, setInspectorOpened] = useState(false);
  if (inspectedModule && !inspectorOpened) setInspectorOpened(true);
  const chainReadout = useMemo(
    () => describeCastPlan(castPlan, resolveBarrelModules(equippedWeapon, openSlots)),
    [castPlan, equippedWeapon, openSlots]
  );
  const isEndlessDarkEval = Boolean(actEval && actEval.referenceLevel >= 41);
  const weaponMountStyle = getWeaponMountStyle(equippedWeapon.archetypeId);

  const isSlotOrbActive =
    !readOnly && activeOrbId !== null && activeOrbId !== 'add_socket';
  const activeOrbMeta = activeOrbId ? CRAFT_ORB_META[activeOrbId] : null;
  const voidDecay = summarizeVoidDecay(castPlan.slotCalibrationLag);
  const decayedSlotIndices = Object.keys(castPlan.slotCalibrationLag ?? {})
    .map((k) => Number(k))
    .filter((idx) => Number.isInteger(idx))
    .sort((a, b) => a - b);
  const firstDecayedSlotIndex =
    decayedSlotIndices.length > 0 ? decayedSlotIndices[0] : null;
  const saturatedSlotIndices = Object.keys(castPlan.slotModifierSaturation ?? {})
    .map((k) => Number(k))
    .filter((idx) => Number.isInteger(idx))
    .sort((a, b) => a - b);
  const duplicateMythicSlotIndices = Object.keys(castPlan.duplicateMythicSlots ?? {})
    .map((k) => Number(k))
    .filter((idx) => Number.isInteger(idx))
    .sort((a, b) => a - b);

  // Dynamically scale circle diameter & rail tightness so 8–10 sockets fit on ONE single barrel row
  const slotCount = equippedWeapon.totalSlots;
  const socketSizing =
    slotCount >= 9
      ? {
          diameter: 'w-[48px] h-[48px] sm:w-[50px] sm:h-[50px]',
          iconSize: 24,
          colClass: 'w-[74px] sm:w-[78px] lg:w-auto lg:flex-1 lg:max-w-[92px]',
          connectorMt: 'mt-[21px] sm:mt-[22px]',
          connectorW: 'w-2 sm:w-2.5',
        }
      : slotCount >= 7
        ? {
            diameter: 'w-[54px] h-[54px] sm:w-[56px] sm:h-[56px]',
            iconSize: 28,
            colClass: 'w-[84px] sm:w-[90px] lg:w-auto lg:flex-1 lg:max-w-[104px]',
            connectorMt: 'mt-[24px] sm:mt-[25px]',
            connectorW: 'w-2.5 sm:w-3',
          }
        : {
            diameter: 'w-[62px] h-[62px] sm:w-[66px] sm:h-[66px]',
            iconSize: 34,
            colClass: 'w-[94px] sm:w-[106px]',
            connectorMt: 'mt-[28px] sm:mt-[30px]',
            connectorW: 'w-3.5 sm:w-4',
          };

  return (
    <section className="space-y-2.5">
      {/* Inspection Preview Banner */}
      {isInspectingPreview && (
        <div
          className={`px-3.5 py-2 rounded-xl border shadow-lg shadow-black/45 flex flex-wrap items-center justify-between gap-2.5 text-xs ${
            canEquipInspected
              ? 'bg-[#1E1A14]/95 border-[#D4A048]/65'
              : 'bg-[#261712]/95 border-amber-400/60'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {canEquipInspected ? (
              <Eye className="w-4 h-4 text-[#F5C563] shrink-0" />
            ) : (
              <Lock className="w-4 h-4 text-amber-300 shrink-0" />
            )}
            <span className="font-semibold text-[#FAF2E2]">
              Previewing {equippedWeapon.name}
            </span>
            <span className="text-[#CFC4B0]">
              {canEquipInspected
                ? 'Mounted weapon unchanged until equipped.'
                : 'Weapon setup is locked during this sortie — inspect-only (cannot swap weapons).'}
              {canEquipInspected && previewOverflowCount > 0 && (
                <strong className="text-amber-300 ml-1">
                  {previewOverflowCount} slotted module
                  {previewOverflowCount === 1 ? '' : 's'} would move to cargo.
                </strong>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canEquipInspected && onEquipInspectedWeapon ? (
              <button
                type="button"
                onClick={onEquipInspectedWeapon}
                className="wh-btn-brass min-h-[32px] px-3.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Mount Weapon
              </button>
            ) : (
              <span
                title="Weapon swapping is locked until this sortie finishes"
                className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1A120E]/90 border border-amber-500/45 text-[11px] font-mono-tabular font-semibold text-amber-300 whitespace-nowrap"
              >
                <Lock className="w-3 h-3 shrink-0" />
                <span>Swap Locked</span>
              </span>
            )}
            {onCancelInspect && (
              <button
                type="button"
                onClick={onCancelInspect}
                className="wh-btn-steel min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Back to Mounted
              </button>
            )}
          </div>
        </div>
      )}

      {/* High-Visibility Void-Decay Warning Strip */}
      {decayedSlotIndices.length > 0 && !isInspectingPreview && (
        <div className="px-3.5 py-2 rounded-xl bg-[#20132B]/95 border border-purple-400/75 shadow-lg shadow-purple-950/45 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div className="min-w-0 leading-snug">
              <span className="font-semibold text-purple-200">
                Void-Decay ({decayedSlotIndices.length} socket
                {decayedSlotIndices.length === 1 ? '' : 's'})
              </span>
              <span className="text-[#DCE4F0] ml-1.5">
                {showExtraDetails
                  ? 'Support modules more than 5 iLvl behind your Endless Dark weapon, projectile, or stage level lose power (~-10% at 10 behind, -25% at 15, -40% at 20, -60% at 30).'
                  : 'Outdated support modules lose power and slow your volley in the Endless Dark.'}
              </span>
            </div>
          </div>
          {!readOnly && onJumpToForge && (
            <button
              type="button"
              onClick={onJumpToForge}
              className="wh-btn-arcane min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Open Forge</span>
            </button>
          )}
        </div>
      )}

      {/* Barrel Overload Notice (4th+ stacked modifier feeding the same projectile) */}
      {saturatedSlotIndices.length > 0 && !isInspectingPreview && (
        <div className="px-3.5 py-2 rounded-xl bg-[#241A10]/95 border border-amber-500/60 shadow-lg shadow-black/45 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0 leading-snug">
              <span className="font-semibold text-amber-200">
                Barrel Overload ({saturatedSlotIndices.length} socket
                {saturatedSlotIndices.length === 1 ? '' : 's'})
              </span>
              <span className="text-[#DED3C1] ml-1.5">
                {showExtraDetails
                  ? 'Stacking 4+ modifiers onto the same projectile tapers each extra support (#4: 80%, #5: 65%, #6: 50%). Split supports across a Trigger chain for full power.'
                  : 'Stacking 4+ modifiers on one shot weakens extra supports. Split supports across a Trigger chain for full power.'}
              </span>
            </div>
          </div>
        </div>
      )}
      {/* Unique-Per-Mythic Duplicate Warning Strip */}
      {duplicateMythicSlotIndices.length > 0 && !isInspectingPreview && (
        <div className="px-3.5 py-2 rounded-xl bg-[#10241D]/95 border border-emerald-400/70 shadow-lg shadow-black/45 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <div className="min-w-0 leading-snug">
              <span className="font-semibold text-emerald-200">
                Unique Mythic Limit ({duplicateMythicSlotIndices.length} duplicate socket
                {duplicateMythicSlotIndices.length === 1 ? '' : 's'})
              </span>
              <span className="text-[#D2E8DE] ml-1.5">
                Each Mythic module aspect is Limit 1 per weapon — duplicate copies are suppressed until removed or swapped.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          CENTERPIECE: PAINTED BIPLANE WEAPON MOUNT WITH SINGLE-ROW ROUND SOCKETS
         ===================================================================== */}
      <div
        className={`relative rounded-2xl border ${weaponMountStyle.borderTintClass} bg-[#120E0B] shadow-[0_14px_34px_rgba(0,0,0,0.7)] overflow-hidden transition-colors duration-200`}
      >
        {/* Painted 1930s Biplane Nose & Per-Chassis Ordnance Cannon Backdrop */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {!mountImgFailed ? (
            <img
              src={HANGAR_ASSETS.planeMount}
              alt="Barnaby's crimson-and-brass biplane nose and horizontal cannon mount resting on hangar trestles"
              referrerPolicy="no-referrer"
              onError={() => setMountImgFailed(true)}
              className="w-full h-full object-cover object-[42%_48%] hangar-engine-hum opacity-85"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background:
                  'radial-gradient(ellipse at 35% 50%, rgba(153, 27, 27, 0.35), rgba(18, 14, 11, 0.96) 72%)',
              }}
            />
          )}

          {/* Warm overhead hangar lamp glow tinted to the mounted weapon class */}
          <div
            aria-hidden="true"
            className="absolute inset-0 hangar-lamp-breath"
            style={{
              background: `radial-gradient(ellipse at 52% 0%, ${weaponMountStyle.lampGlowRgba}, transparent 58%)`,
            }}
          />

          {/* Soft vignette protecting top/bottom text while keeping the painted plane & barrel clearly visible */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#0D0A08]/82 via-[#100D0B]/28 to-[#0B0B0F]/92"
          />
        </div>

        {/* TOP HEADER OVERLAY (no boxed cards — direct engraved brass typography) */}
        <div className="relative z-10 px-4 sm:px-5 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <WeaponIcon archetypeId={equippedWeapon.archetypeId} size={28} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                  {equippedWeapon.name}
                </h3>
                <Term id="ilvl" plain>
                  <ItemLevelBadge level={equippedWeapon.itemLevel} size="xs" />
                </Term>
                <Term id="rarity" plain>
                  <ItemRarityBadge rarity={equippedWeapon.rarity} size="xs" />
                </Term>
                {voidDecay.decayedSlotCount > 0 && (
                  <span
                    title={`${voidDecay.decayedSlotCount} lagging module${voidDecay.decayedSlotCount === 1 ? '' : 's'} totaling -${voidDecay.totalDecayPct}% Void-Decay — upgrade in Forge or swap higher-iLvl drops`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2A0E46]/95 border border-purple-400 text-[10.5px] font-mono-tabular font-bold text-purple-100 shadow-[0_0_12px_rgba(168,85,247,0.5)]"
                  >
                    <AlertTriangle className="w-3 h-3 text-fuchsia-300 shrink-0" />
                    <span>
                      Void-Decay -{voidDecay.totalDecayPct}% ({voidDecay.decayedSlotCount})
                    </span>
                  </span>
                )}
                {isInspectingPreview && (
                  <span className="text-[11px] font-mono-tabular font-semibold text-[#F5C563]">
                    Preview
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono-tabular text-[#DFD1B8] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] mt-0.5">
                <span>{equippedWeapon.baseStats.damageMult.toFixed(2)}× Dmg</span>
                <span aria-hidden="true" className="text-[#8B7351]">·</span>
                <span>{equippedWeapon.baseStats.cadenceMult.toFixed(2)}× Fire Rate</span>
                <span aria-hidden="true" className="text-[#8B7351]">·</span>
                <span>{equippedWeapon.baseStats.velocityMult.toFixed(2)}× Shot Spd</span>
                <span aria-hidden="true" className="text-[#8B7351]">·</span>
                <span
                  title="Shot-weighted effective critical strike chance across all compiled projectiles in this weapon."
                  className={
                    castPlan.overallCritChance > 0
                      ? 'text-[#FDE047] font-semibold'
                      : 'text-[#A6977E]'
                  }
                >
                  {Math.round(castPlan.overallCritChance * 100)}% Crit
                  {castPlan.overallCritChance > 0 && castPlan.overallCritMult > 1.76
                    ? ` (${castPlan.overallCritMult.toFixed(2)}×)`
                    : ''}
                </span>
              </div>
              {equippedWeapon.specialtyName && (
                <div className="text-[11px] text-teal-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-snug mt-0.5">
                  <strong className="text-teal-300">{equippedWeapon.specialtyName}</strong>
                  {equippedWeapon.specialtySummary && (
                    <span className="text-[#D4E3EE] ml-1.5">
                      · {equippedWeapon.specialtySummary}
                    </span>
                  )}
                </div>
              )}
              {equippedWeapon.mythicAspectId &&
                MYTHIC_WEAPON_ASPECTS[equippedWeapon.mythicAspectId] && (
                  <div className="text-[11px] text-emerald-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-snug mt-0.5">
                    <strong className="text-emerald-300">
                      Mythic · {MYTHIC_WEAPON_ASPECTS[equippedWeapon.mythicAspectId].name}
                    </strong>
                    <span className="text-[#D6EFE4] ml-1.5">
                      · {MYTHIC_WEAPON_ASPECTS[equippedWeapon.mythicAspectId].aspectSummary}
                    </span>
                  </div>
                )}
              {actEval && (
                <div className="text-[11px] font-mono-tabular text-[#E3D8C5] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-tight mt-0.5">
                  <Term id="build_rating">
                    {isEndlessDarkEval ? 'Depth' : `Act ${actEval.actNumber}`} rating
                  </Term>{' '}
                  <strong className={TIER_TEXT_CLASSES[actEval.tier]}>
                    {actEval.tier}
                  </strong>{' '}
                  <span className="text-[#C7BA9F]">
                    · {actEval.verdictLabel}
                    <span className="font-sans text-[#B8AA8F]">
                      {' '}({describeBuildRating(actEval, isEndlessDarkEval)})
                    </span>
                    {showExtraDetails && (
                      <>
                        {' '}· {actEval.singleTargetDps} DPS · ~{actEval.actBossTtkSec}s Boss
                      </>
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>

          {showExtraDetails && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#EFE5D1] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              <span className="text-[#F5C563] font-bold">
                {(
                  castPlan.blocks.length / Math.max(0.05, castPlan.totalCycleDuration)
                ).toFixed(1)}
                /s
              </span>
              {castPlan.blocks.length > 1 && (
                <>
                  <span aria-hidden="true" className="text-[#8B7351]">·</span>
                  <span>{castPlan.totalCycleDuration.toFixed(2)}s volley</span>
                </>
              )}
              <span aria-hidden="true" className="text-[#8B7351]">·</span>
              <span>Burst ~{castPlan.estimatedBurst}</span>
              {castPlan.maxDepth > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#8B7351]">·</span>
                  <span className="text-violet-300">Depth {castPlan.maxDepth}/3</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* ===================================================================
            COMPACT SINGLE-ROW ROUND SOCKETS OVER THE MOUNTED GUN BARREL
           =================================================================== */}
        <div className="relative z-10 px-3 sm:px-5 pt-3 pb-4 sm:pt-5 sm:pb-5">
          <div className="flex items-center justify-between gap-2 mb-2 text-[10.5px] font-mono-tabular text-[#E5D2AE] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <span className="inline-flex items-center gap-2">
              <Term id="cast_order">Fires left → right</Term>
              <Term id="socket_key">Reading the sockets</Term>
            </span>
            <span className="hidden sm:inline text-[#C9BA9F]">
              Click a socket to inspect &amp; swap, drag to reorder, or right-click to eject
            </span>
          </div>

          {/* Always ONE clean horizontal barrel rail (lg+ fits all 8–10 slots without wrapping; mobile scrolls smoothly) */}
          <div className="relative flex flex-nowrap items-start justify-start lg:justify-center overflow-x-auto lg:overflow-x-visible pb-1 pt-5 hangar-scroll">
            {Array.from({ length: slotCount }).map((_, idx) => {
              const lockedMod = equippedWeapon.lockedSlots[idx];
              const slottedMod = lockedMod ?? openSlots[idx] ?? null;
              const isLocked = Boolean(lockedMod);
              const isSelected = selectedSlot === idx;
              const isValidTapTarget =
                !readOnly &&
                !isLocked &&
                (selectedCargoId !== null ||
                  (selectedSlot !== null && selectedSlot !== idx));
              const isTutorialTarget =
                !readOnly && !isLocked && tutorialHighlightSlotIndex === idx;
              const depth = castPlan.slotDepths[idx] ?? 0;
              const isUnused = Boolean(slottedMod && castPlan.unusedSlots[idx]);
              const calLag = slottedMod
                ? castPlan.slotCalibrationLag?.[idx]
                : undefined;
              const satInfo = slottedMod
                ? castPlan.slotModifierSaturation?.[idx]
                : undefined;
              const kindStyle = slottedMod
                ? MODULE_KIND_RING_STYLES[slottedMod.kind]
                : null;
              const formatted = slottedMod
                ? formatModuleStatLines(slottedMod)
                : null;
              const compiledSlotNode =
                slottedMod?.kind === 'projectile'
                  ? castPlan.slotCompiledNodes?.[idx]
                  : undefined;
              const orbValidation =
                isSlotOrbActive && activeOrbId
                  ? isLocked
                    ? validateOrbOnLockedSlot(activeOrbId, equippedWeapon, idx)
                    : validateOrbOnOpenSlot(
                        activeOrbId,
                        equippedWeapon,
                        idx,
                        openSlots[idx]
                      )
                  : null;
              const isValidOrbTarget = Boolean(orbValidation?.valid);

              const ringStateClass = isSlotOrbActive
                ? isValidOrbTarget && activeOrbMeta
                  ? `${activeOrbMeta.borderClass} ring-2 ring-purple-300/80 shadow-[0_0_16px_rgba(192,132,252,0.5)] cursor-pointer`
                  : 'border-[#3A3530] opacity-40 cursor-not-allowed'
                : isTutorialTarget
                  ? 'border-[#FDE047] ring-2 ring-[#F5B041]/90 shadow-[0_0_18px_rgba(245,176,65,0.65)] cursor-pointer'
                  : isSelected
                    ? 'border-[#FDE047] ring-2 ring-[#F5B041] shadow-[0_0_20px_rgba(245,176,65,0.75)] scale-105 cursor-pointer'
                    : isValidTapTarget
                      ? 'border-[#F5B041] ring-1 ring-[#D4A048]/80 shadow-[0_0_14px_rgba(212,160,72,0.5)] cursor-pointer'
                      : calLag
                        ? 'border-purple-400 ring-2 ring-fuchsia-500/85 bg-[#240B3B]/90 shadow-[inset_0_0_14px_rgba(192,132,252,0.35),0_0_18px_rgba(168,85,247,0.75)] cursor-pointer'
                        : satInfo
                          ? 'border-amber-400/85 ring-1 ring-amber-500/55 shadow-[0_0_12px_rgba(245,158,11,0.35)] cursor-pointer'
                          : isUnused
                            ? 'border-amber-500/50 opacity-75 hover:opacity-100 cursor-pointer'
                            : isLocked
                              ? 'border-[#F5C563] ring-2 ring-[#D4A048]/75 ring-offset-1 ring-offset-[#120E0A] bg-[#261A0C]/92 shadow-[inset_0_0_14px_rgba(245,176,65,0.32),0_0_16px_rgba(212,160,72,0.48)] cursor-pointer'
                              : kindStyle
                                ? `${kindStyle.ringClass} cursor-pointer`
                                : 'border-dashed border-[#9C8057]/65 hover:border-[#F5C563] cursor-pointer';

              const shortStatLine = isUnused
                ? slottedMod?.applyDirection === 'backward'
                  ? 'Needs prior shot'
                  : 'Needs shot'
                : calLag
                  ? `-${Math.round((1 - calLag.efficiencyMult) * 100)}% decay`
                  : satInfo
                    ? `${Math.round(satInfo.effectivenessMult * 100)}% eff (#${satInfo.ordinal})`
                    : formatted
                      ? formatted.coreLines[0] ?? ''
                      : '';

              const handleActivateSocket = () => {
                if (isSlotOrbActive && onApplyOrbToSlot) {
                  onApplyOrbToSlot(idx, isLocked);
                  return;
                }
                onSlotClick(idx);
              };

              return (
                <div
                  key={idx}
                  className={`flex items-start shrink-0 lg:shrink ${
                    slotCount >= 7 ? 'lg:flex-1 lg:min-w-0' : ''
                  }`}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    data-socket-index={idx}
                    data-tutorial-target={
                      isTutorialTarget
                        ? 'ordnance-tutorial-slot'
                        : firstDecayedSlotIndex === idx
                          ? 'void-decay-slot'
                          : undefined
                    }
                    aria-label={
                      slottedMod
                        ? `Socket ${idx + 1}: ${slottedMod.name} (${RARITY_META[slottedMod.rarity].label}, item level ${slottedMod.itemLevel})${depth > 0 && !isUnused ? `, part of trigger ${depth}` : ''}${isUnused ? ', does nothing yet' : ''}${isLocked ? ' (Riveted)' : ''}${isSelected ? ' (Selected)' : ''}`
                        : `Socket ${idx + 1}: Empty${isSelected ? ' (Selected)' : ''}`
                    }
                    aria-pressed={isSelected}
                    draggable={
                      !readOnly && !isSlotOrbActive && !isLocked && Boolean(slottedMod)
                    }
                    onDragStart={() =>
                      onSetDragPayload({ source: 'slot', slotIndex: idx })
                    }
                    onDragOver={(e) => {
                      if (!readOnly && !isSlotOrbActive && !isLocked) {
                        e.preventDefault();
                      }
                    }}
                    onDrop={() => onDropOnSlot(idx)}
                    onClick={handleActivateSocket}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleActivateSocket();
                      }
                    }}
                    onMouseEnter={() => onHoverModule(slottedMod, idx)}
                    onMouseLeave={() => onHoverModule(null, null)}
                    onFocus={() => {
                      if (slottedMod) onHoverModule(slottedMod, idx);
                    }}
                    onBlur={() => onHoverModule(null, null)}
                    onContextMenu={(e) => {
                      if (!readOnly && !isSlotOrbActive && !isLocked && slottedMod) {
                        e.preventDefault();
                        onUnequipSlot(idx);
                      }
                    }}
                    className={`group flex flex-col items-center min-w-0 cursor-pointer focus:outline-none ${socketSizing.colClass}`}
                  >
                    {/* ROUND RECESSED MECHANICAL SOCKET */}
                    <div
                      title={
                        calLag
                          ? `Void-Decay: -${Math.round((1 - calLag.efficiencyMult) * 100)}% module power (${calLag.gapIlvl} iLvl behind). Upgrade in Forge or swap higher-iLvl drop.`
                          : satInfo
                            ? `Barrel Saturation: modifier #${satInfo.ordinal} on this projectile runs at ${Math.round(satInfo.effectivenessMult * 100)}% effectiveness. Split across a Trigger chain for 100%.`
                            : isLocked
                              ? 'Riveted Innate Socket: permanently bolted into this weapon chassis'
                              : undefined
                      }
                      className={`relative ${socketSizing.diameter} rounded-full border-[2.5px] wh-socket-well flex items-center justify-center transition-all duration-150 ${ringStateClass}`}
                    >
                      {/* Tutorial Callout OR Selected State Pill */}
                      {isTutorialTarget && !isSlotOrbActive ? (
                        <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded bg-[#F5B041] text-[#140D05] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                          2. Click Socket
                        </span>
                      ) : isSelected && !isSlotOrbActive ? (
                        <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded bg-[#FDE047] text-[#140D05] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                          Selected
                        </span>
                      ) : null}

                      {/* Subtle Inner Machined Ring (tinted purple on Void-Decay, brass-plate on Riveted) */}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-[3px] rounded-full border ${
                          calLag
                            ? 'border-purple-300/65 bg-purple-600/20'
                            : isLocked
                              ? 'border-[#F5C563]/65 bg-[#F5B041]/10'
                              : 'border-[#F5D28B]/18'
                        }`}
                      />

                      {/* Physical Brass Rivet Studs on Riveted Innate Sockets */}
                      {isLocked && (
                        <>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1 left-1 z-10 w-2 h-2 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#D4A048] to-[#5C3D12] border border-[#2B1B07] shadow-sm"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1 right-1 z-10 w-2 h-2 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#D4A048] to-[#5C3D12] border border-[#2B1B07] shadow-sm"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-1 left-1 z-10 w-2 h-2 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#D4A048] to-[#5C3D12] border border-[#2B1B07] shadow-sm"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-1 right-1 z-10 w-2 h-2 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#D4A048] to-[#5C3D12] border border-[#2B1B07] shadow-sm"
                          />
                        </>
                      )}

                      {/* Slot Index Stamp (Top-Left of Circle) */}
                      <span
                        className={`pointer-events-none absolute -top-1.5 -left-1 z-10 min-w-[18px] h-[17px] px-1 rounded-full border text-[8.5px] font-mono-tabular font-bold flex items-center justify-center shadow ${
                          depth > 0 && slottedMod && !isUnused
                            ? 'bg-[#22152E] border-violet-400/80 text-violet-200'
                            : isLocked
                              ? 'bg-[#3A250C] border-[#FDE047] text-[#FEF08A]'
                              : 'bg-[#171310] border-[#7E6138] text-[#E6D6BC]'
                        }`}
                      >
                        {idx + 1}
                      </span>

                      {/* Locked Padlock OR Quick Eject Button (Top-Right of Circle — >=36px mobile hit area) */}
                      {isLocked ? (
                        <span
                          title="Riveted Innate Module (permanently bolted into this weapon)"
                          className="pointer-events-none absolute -top-2 -right-1.5 z-10 w-5 h-5 rounded-full bg-[#3D270C] border-[1.5px] border-[#FDE047] flex items-center justify-center shadow-[0_0_8px_rgba(250,204,21,0.55)]"
                        >
                          <Lock className="w-3 h-3 text-[#FEF08A]" />
                        </span>
                      ) : (
                        slottedMod &&
                        !readOnly && (
                          <button
                            type="button"
                            aria-label={`Remove slot ${idx + 1}`}
                            title="Eject module to cargo"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUnequipSlot(idx);
                              if (selectedSlot === idx) onClearSelection();
                            }}
                            className="absolute -top-3.5 -right-3.5 sm:-top-2 sm:-right-2 z-20 w-9 h-9 sm:w-6 sm:h-6 rounded-full flex items-center justify-center cursor-pointer group/eject"
                          >
                            <span className="w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-[#1C1414]/95 group-hover/eject:bg-rose-700 border border-[#7E634C] group-hover/eject:border-rose-300 text-[#E6D6C5] group-hover/eject:text-white flex items-center justify-center transition-colors shadow">
                              <X className="w-3 h-3 sm:w-2.5 sm:h-2.5" />
                            </span>
                          </button>
                        )
                      )}

                      {/* Center Module Icon or Empty Socket Chamber */}
                      {slottedMod ? (
                        <div className="relative flex items-center justify-center group-hover:scale-105 transition-transform">
                          <ModuleIcon
                            module={slottedMod}
                            size={socketSizing.iconSize}
                            framed={false}
                          />
                        </div>
                      ) : (
                        <span
                          className={`text-xs font-mono-tabular ${
                            isValidTapTarget
                              ? 'text-[#FDE047] font-bold'
                              : 'text-[#8E744F]/85'
                          }`}
                        >
                          +
                        </span>
                      )}

                      {/* Compact Rim iLvl / Saturation Stamp */}
                      {slottedMod && (
                        <span
                          className={`pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-10 px-1.5 rounded text-[8.5px] font-mono-tabular font-bold leading-tight whitespace-nowrap shadow ${
                            calLag
                              ? 'bg-[#2B0F47] text-purple-100 border border-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.65)]'
                              : satInfo
                                ? 'bg-[#2C1B0B] text-amber-200 border border-amber-400/80'
                                : isLocked
                                  ? 'bg-[#2E1E0A] text-[#FEF08A] border border-[#E5B45D]/90'
                                  : 'bg-[#120F0C]/95 text-[#E5D7BE]'
                          }`}
                        >
                          {calLag ? (
                            <span className="inline-flex items-center gap-0.5">
                              <AlertTriangle className="w-2.5 h-2.5 text-fuchsia-300" />
                              Lv {slottedMod.itemLevel}
                            </span>
                          ) : satInfo ? (
                            `${Math.round(satInfo.effectivenessMult * 100)}%`
                          ) : (
                            `Lv ${slottedMod.itemLevel}`
                          )}
                        </span>
                      )}
                    </div>

                    {/* CLEAN FLOATING LABEL (CLICKABLE WITH SOCKET) DIRECTLY BENEATH EACH SOCKET */}
                    <div className="mt-2.5 w-full px-0.5 text-center">
                      {slottedMod ? (
                        <>
                          <div
                            className={`${
                              slotCount >= 9 ? 'text-[9.5px]' : 'text-[10px]'
                            } font-semibold leading-[1.15] line-clamp-2 break-words drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] ${
                              kindStyle ? kindStyle.badgeTextClass : 'text-[#F5EFE2]'
                            }`}
                            title={slottedMod.name}
                          >
                            {slottedMod.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1">
                            <ItemRarityBadge
                              rarity={slottedMod.rarity}
                              size="2xs"
                              variant="short"
                            />
                            {depth > 0 && !isUnused && (
                              <span
                                title={`Part of what Trigger ${depth} launches, not the gun's direct fire (chains stop at 3).`}
                                className="inline-flex items-center px-1 py-[1px] rounded bg-[#22152E] border border-violet-400/75 text-[7.5px] font-mono-tabular font-bold uppercase tracking-wider text-violet-200 shadow-sm whitespace-nowrap"
                              >
                                Trigger {depth}
                              </span>
                            )}
                            {isLocked && (
                              <span
                                title="Riveted Innate Module"
                                className="inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-[#2F200C] border border-[#F5B041]/85 text-[7.5px] font-mono-tabular font-bold uppercase tracking-wider text-[#FDE047] shadow-sm"
                              >
                                <Lock className="w-2 h-2 shrink-0" />
                                Riveted
                              </span>
                            )}
                          </div>
                          <div
                            className={`text-[9px] font-mono-tabular leading-tight truncate mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] ${
                              isValidTapTarget
                                ? 'text-[#FDE047] font-semibold'
                                : isUnused
                                  ? 'text-amber-300'
                                  : calLag
                                    ? 'text-purple-300 font-bold'
                                    : satInfo
                                      ? 'text-amber-200'
                                      : 'text-[#DCD1BC]'
                            }`}
                            title={shortStatLine}
                          >
                            {isValidTapTarget ? 'Swap' : shortStatLine}
                          </div>
                          {compiledSlotNode &&
                            compiledSlotNode.critChance > 0 &&
                            !isUnused &&
                            !isValidTapTarget && (
                              <div
                                className="text-[8.5px] font-mono-tabular leading-tight truncate text-[#FDE047] drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)]"
                                title={`Compiled Crit: ${Math.round(compiledSlotNode.critChance * 100)}% (${compiledSlotNode.critMult.toFixed(2)}×)`}
                              >
                                {Math.round(compiledSlotNode.critChance * 100)}% Crit
                                {compiledSlotNode.critMult > 1.76
                                  ? ` · ${compiledSlotNode.critMult.toFixed(1)}×`
                                  : ''}
                              </div>
                            )}
                        </>
                      ) : (
                        <div
                          className={`text-[9.5px] font-mono-tabular drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                            isValidTapTarget
                              ? 'text-[#FDE047] font-semibold'
                              : 'text-[#9A876B]'
                          }`}
                        >
                          {isValidTapTarget
                            ? selectedCargoId
                              ? 'Seat here'
                              : 'Move here'
                            : 'Empty'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* SLIM BRASS FEED CONDUIT BETWEEN ADJACENT SOCKETS */}
                  {idx < slotCount - 1 && (() => {
                    const nextMod =
                      equippedWeapon.lockedSlots[idx + 1] ?? openSlots[idx + 1] ?? null;
                    const isBackwardFeed = nextMod?.applyDirection === 'backward';
                    return (
                      <div
                        aria-hidden="true"
                        className={`flex items-center -mx-0.5 shrink-0 ${socketSizing.connectorMt}`}
                      >
                        <div
                          className={`h-[3.5px] ${socketSizing.connectorW} rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.8)] relative flex items-center justify-center ${
                            isBackwardFeed
                              ? 'bg-gradient-to-b from-violet-300 to-violet-700'
                              : 'bg-gradient-to-b from-[#E7BC6A] to-[#7D5317]'
                          }`}
                        >
                          {isBackwardFeed ? (
                            <ChevronLeft className="w-3 h-3 text-[#FDE047] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-[#FFF5D6] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>

          {/* Inline Selection & Swap Action Bar (below barrel rail so clicking sockets never shifts them!) */}
          {!readOnly && (selectedCargoId || selectedSlot !== null) && (() => {
            const selectedSlotMod =
              selectedSlot !== null
                ? equippedWeapon.lockedSlots[selectedSlot] ??
                  openSlots[selectedSlot] ??
                  null
                : null;
            return (
              <div className="mt-3 px-3 py-2 rounded-xl bg-[#241B11]/95 border border-[#F5B041]/75 shadow-md shadow-black/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#F8EEDB] font-medium leading-snug">
                  {selectedCargoId
                    ? 'Click any unriveted barrel socket above to seat this module'
                    : selectedSlotMod
                      ? `Socket #${(selectedSlot ?? 0) + 1} (${selectedSlotMod.name}) selected — click another socket to move/swap, or pick a crate below`
                      : `Socket #${(selectedSlot ?? 0) + 1} (Empty) selected — click another socket to swap, or pick a crate below`}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {selectedCargoId && (
                    <button
                      type="button"
                      onClick={() => {
                        onQuickEquipModule(selectedCargoId);
                        onClearSelection();
                      }}
                      className="wh-btn-brass min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Quick Seat
                    </button>
                  )}
                  {selectedSlot !== null && openSlots[selectedSlot] && (
                    <button
                      type="button"
                      onClick={() => {
                        onUnequipSlot(selectedSlot);
                        onClearSelection();
                      }}
                      className="wh-btn-crimson min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Eject
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClearSelection}
                    className="wh-btn-steel min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            );
          })()}
        </div>

        {/* STREAMLINED BOTTOM TELEMETRY & LIVE MODULE INSPECTOR CARD */}
        <div className="relative z-10 px-4 sm:px-5 py-2.5 bg-gradient-to-t from-[#0A0B0F]/96 via-[#0E0D0C]/90 to-transparent space-y-2">
          {/* Plain-language chain readout: what this barrel actually does, in words */}
          <div
            data-testid="ordnance-chain-readout"
            data-tutorial-target="ordnance-chain-readout"
            className="space-y-1"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-0.5">
                {chainReadout.sentences.map((line, i) => (
                  <p key={i} className="text-[12px] text-[#F4EFE6] leading-snug">
                    {line}
                  </p>
                ))}
              </div>
              {actEval && (
                <button
                  type="button"
                  aria-expanded={explainOpen}
                  aria-controls="hangar-explain-build"
                  onClick={() => setExplainOpen((v) => !v)}
                  className="wh-btn-steel shrink-0 min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{explainOpen ? 'Hide explanation' : 'Explain my build'}</span>
                </button>
              )}
            </div>

            {chainReadout.issues.map((issue, i) => (
              <div
                key={i}
                className="flex items-start gap-1.5 text-[11px] text-amber-300/95 leading-snug"
              >
                <AlertTriangle className="w-3 h-3 shrink-0 mt-[2px]" />
                <span>{issue}</span>
              </div>
            ))}

            {explainOpen && actEval && (
              <div
                id="hangar-explain-build"
                className="mt-1 px-3 py-2 rounded-lg bg-[#16120D]/95 border border-[#D4A048]/45 text-[11.5px] leading-snug text-[#E8DDC8] space-y-1"
              >
                <p>
                  <strong className="text-[#F5C563]">Rating:</strong>{' '}
                  <strong className={TIER_TEXT_CLASSES[actEval.tier]}>{actEval.tier}</strong>{' '}
                  ({actEval.verdictLabel}), {describeBuildRating(actEval, isEndlessDarkEval)}.
                  {' '}This compares your damage against what{' '}
                  {isEndlessDarkEval ? 'this depth' : `Act ${actEval.actNumber}`}'s waves and boss demand.
                </p>
                <p>
                  <strong className="text-[#F5C563]">Style:</strong> {describeBuildRole(actEval)}
                </p>
                {chainReadout.issues.length > 0 ? (
                  <p>
                    <strong className="text-[#F5C563]">Quick win:</strong> fix the amber slots above;
                    they are taking up space without doing anything.
                  </p>
                ) : actEval.tier === 'C' || actEval.tier === 'D' ? (
                  <p>
                    <strong className="text-[#F5C563]">Quick win:</strong> swap in higher iLvl gear
                    from recent stages, or put a damage Modifier right before your main projectile.
                  </p>
                ) : null}
                {clearGuidance && (
                  <p>
                    <strong className="text-[#F5C563]">Tip:</strong> {clearGuidance.detail}
                  </p>
                )}
              </div>
            )}

            {showExtraDetails &&
              (castPlan.summaryLines.length > 0 || castPlan.warnings.length > 0) && (
                <div className="pt-1 space-y-0.5 border-t border-[#D4A048]/15">
                  {castPlan.summaryLines.map((line, i) => (
                    <div
                      key={`s-${i}`}
                      className="text-[11px] font-mono-tabular text-[#CFC3AD] leading-snug"
                    >
                      {line}
                    </div>
                  ))}
                  {castPlan.warnings.map((w, i) => (
                    <div
                      key={`w-${i}`}
                      className="text-[10.5px] font-mono-tabular text-amber-300/80"
                    >
                      {w}
                    </div>
                  ))}
                </div>
              )}
          </div>

          {/* Dedicated Module Inspector Detail Card: a one-line hint until something is inspected,
              then a fixed height (prevents layout-shift hover flicker on cargo crates below) */}
          {!inspectorOpened ? (
            <div
              data-testid="ordnance-module-inspector"
              className="text-[11px] text-[#9F907A] italic"
            >
              Tip: hover or tap a socket or crate to see what it does.
            </div>
          ) : (
          <div
            data-testid="ordnance-module-inspector"
            className={`h-[104px] sm:h-[96px] overflow-y-auto hangar-scroll rounded-lg border px-3 py-2 transition-colors flex flex-col ${
              inspectedModule
                ? 'bg-[#16120D]/95 border-[#D4A048]/55 shadow-[inset_0_1px_0_rgba(245,197,99,0.16)]'
                : 'bg-[#100D0A]/70 border-[#D4A048]/20'
            }`}
          >
            {inspectedModule ? (
              (() => {
                const fmt = formatModuleStatLines(inspectedModule);
                const isInspectedLocked =
                  inspectedSlotIndex !== null &&
                  Boolean(equippedWeapon.lockedSlots[inspectedSlotIndex]);
                const inspectedLag =
                  inspectedSlotIndex !== null
                    ? castPlan.slotCalibrationLag?.[inspectedSlotIndex]
                    : undefined;
                const inspectedSat =
                  inspectedSlotIndex !== null
                    ? castPlan.slotModifierSaturation?.[inspectedSlotIndex]
                    : undefined;
                const inspectedUnused =
                  inspectedSlotIndex !== null &&
                  Boolean(castPlan.unusedSlots[inspectedSlotIndex]);
                const inspectedCompiledNode =
                  inspectedSlotIndex !== null && inspectedModule.kind === 'projectile'
                    ? castPlan.slotCompiledNodes?.[inspectedSlotIndex]
                    : undefined;
                return (
                  <div className="my-auto space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-snug">
                      <ModuleIcon module={inspectedModule} size={22} />
                      <span className="font-display font-bold text-[#FAF2E2]">
                        {inspectedModule.name}
                      </span>
                      <Term id="ilvl" plain>
                        <ItemLevelBadge level={inspectedModule.itemLevel} size="xs" />
                      </Term>
                      <Term id="rarity" plain>
                        <ItemRarityBadge rarity={inspectedModule.rarity} size="xs" />
                      </Term>
                      {inspectedSlotIndex !== null && (
                        <span className="px-1.5 py-0.5 rounded bg-[#231B11] border border-[#D4A048]/45 text-[10px] font-mono-tabular font-semibold text-[#F5C563]">
                          Socket #{inspectedSlotIndex + 1}
                          {isInspectedLocked ? ' · Riveted' : ''}
                        </span>
                      )}
                      {inspectedSat && (
                        <span className="px-1.5 py-0.5 rounded bg-[#2C1B0B] border border-amber-400/60 text-[10px] font-mono-tabular font-semibold text-amber-200">
                          Overload #{inspectedSat.ordinal} · {Math.round(inspectedSat.effectivenessMult * 100)}% power
                        </span>
                      )}
                      <Term id={inspectedModule.kind}>
                        <span className={`text-[11px] font-semibold ${KIND_ACCENTS[inspectedModule.kind]}`}>
                          {KIND_LABELS[inspectedModule.kind]}
                        </span>
                      </Term>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-snug">
                      <span className="font-mono-tabular font-semibold text-[#F1E8D6]">
                        <GlossaryText text={fmt.coreLines.join(' · ')} />
                      </span>
                      {fmt.bonusLines.length > 0 && (
                        <>
                          <span aria-hidden="true" className="text-[#6B5A42]">·</span>
                          <span className="font-mono-tabular text-emerald-300 font-medium">
                            Bonus: {fmt.bonusLines.join(' · ')}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true" className="text-[#6B5A42]">·</span>
                      <span className="text-[#C7BCA8]">
                        {inspectedModule.summary}
                      </span>
                    </div>

                    {inspectedCompiledNode && !inspectedUnused && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-mono-tabular leading-snug text-[#E5D7BE]">
                        <span className="text-[#C7B391] font-semibold">Compiled:</span>
                        <span>
                          {inspectedCompiledNode.count > 1
                            ? `${inspectedCompiledNode.count}× `
                            : ''}
                          {inspectedCompiledNode.damage} dmg
                        </span>
                        <span aria-hidden="true" className="text-[#6B5A42]">·</span>
                        <span
                          className={
                            inspectedCompiledNode.critChance > 0
                              ? 'text-[#FDE047] font-semibold'
                              : 'text-[#A6977E]'
                          }
                        >
                          {Math.round(inspectedCompiledNode.critChance * 100)}% Crit
                          {inspectedCompiledNode.critChance > 0
                            ? ` (${inspectedCompiledNode.critMult.toFixed(2)}×)`
                            : ''}
                        </span>
                        {inspectedCompiledNode.depth > 0 && (
                          <>
                            <span aria-hidden="true" className="text-[#6B5A42]">·</span>
                            <Term id="trigger_depth">
                              <span className="text-violet-300">
                                Launched by Trigger {inspectedCompiledNode.depth}
                                {showExtraDetails
                                  ? ` (${inspectedCompiledNode.chainDamageMult.toFixed(2)}×)`
                                  : ''}
                              </span>
                            </Term>
                          </>
                        )}
                      </div>
                    )}

                    {(inspectedUnused || inspectedLag || inspectedSat) && (
                      <div
                        className={`text-[10.5px] font-mono-tabular leading-snug ${
                          inspectedLag && !inspectedUnused
                            ? 'text-purple-300 font-semibold'
                            : 'text-amber-300'
                        }`}
                      >
                        {inspectedUnused
                          ? 'Needs a projectile to its right (or after its trigger) to fire.'
                          : inspectedLag
                            ? `Void-Decay active: -${Math.round((1 - inspectedLag.efficiencyMult) * 100)}% module power (upgrade in Forge or swap higher level).`
                            : inspectedSat
                              ? `Barrel Overload: support #${inspectedSat.ordinal} on this shot runs at ${Math.round(inspectedSat.effectivenessMult * 100)}% power (split supports across a Trigger chain for full power).`
                              : null}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="my-auto text-[11px] text-[#B3A48D]">
                Hover or tap any barrel socket or supply crate below to inspect its details.
              </div>
            )}
          </div>
          )}
        </div>
      </div>

      {/* Quiet Warm-Brass Low Wave-Clear Guidance Strip (gated by Build & Farming Guidance setting) */}
      {clearGuidance && !isInspectingPreview && (
        <div className="px-3.5 py-2.5 rounded-xl bg-[#1A150E]/92 border border-[#D4A048]/45 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <Compass className="w-4 h-4 text-[#F5C563] shrink-0 mt-0.5" />
            <div className="min-w-0 leading-snug">
              <span className="font-semibold text-[#FDE68A]">
                {clearGuidance.headline}
              </span>
              <span aria-hidden="true" className="text-[#8B7351] mx-1.5">
                ·
              </span>
              <span className="text-[#DDD2BE]">
                {clearGuidance.detail}
              </span>
            </div>
          </div>
          {onDisablePlayerGuidance && (
            <button
              type="button"
              onClick={onDisablePlayerGuidance}
              title="Silence build & farming tips globally (re-enable anytime in Settings)"
              className="wh-btn-steel min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-semibold text-[#CBD5E1] cursor-pointer whitespace-nowrap shrink-0"
            >
              Hide Tips
            </button>
          )}
        </div>
      )}
    </section>
  );
}
