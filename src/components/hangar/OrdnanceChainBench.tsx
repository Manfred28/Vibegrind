import {
  AlertTriangle,
  BookOpen,
  Compass,
  Eye,
  GitBranch,
  Hammer,
  Lock,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ActBuildEvaluation } from '../../game/balanceAnalyzer';
import {
  describeSuggestionStep,
  getBuildSuggestionHeadline,
  type BuildSuggestion,
} from '../../game/buildAdvisor';
import {
  getSlotLayout,
  getWeaponTopology,
  MYTHIC_WEAPON_ASPECTS,
} from '../../game/catalog';
import {
  SHARED_STEM_MOD_EFFICIENCY,
  summarizeVoidDecay,
} from '../../game/chainCompiler';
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
  WeaponItem,
} from '../../game/types';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemRarityBadge } from '../ItemRarityBadge';
import { GlossaryText, Term } from '../Term';
import {
  getWeaponMountStyle,
  HANGAR_ASSETS,
} from './hangarAssets';
import {
  DragOrdnancePayload,
  formatModuleStatLines,
  KIND_ACCENTS,
  KIND_LABELS,
} from './moduleFormatting';
import { ModuleIcon } from './ModuleIcon';
import { SlotRow, type SocketSizing } from './SlotRow';
import { WeaponIcon } from './WeaponIcon';

function BuildSuggestionStrip({
  suggestion,
  onApply,
}: {
  suggestion: BuildSuggestion;
  onApply: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      data-testid="build-suggestion"
      className="px-3.5 py-2.5 rounded-xl bg-[#1A150E]/92 border border-[#D4A048]/45 flex flex-wrap items-center justify-between gap-2.5 text-xs"
    >
      {open ? (
        <>
          <div className="min-w-0 flex-1 leading-snug text-[#DDD2BE]">
            {suggestion.steps.map((step) => {
              const text = describeSuggestionStep(step);
              return <div key={text}>{text}</div>;
            })}
            <div className="text-xs text-emerald-300">
              Rating <span className="font-mono-tabular">{suggestion.before.toFixed(2)}× → {suggestion.after.toFixed(2)}×</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onApply}
            className="wh-btn-brass min-h-[32px] px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Apply
          </button>
        </>
      ) : (
        <>
          <span className="text-[#FDE68A] font-semibold">
            {getBuildSuggestionHeadline(suggestion)}
          </span>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="wh-btn-steel min-h-[32px] px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Suggest an improvement
          </button>
        </>
      )}
    </div>
  );
}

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
  suggestion?: BuildSuggestion | null;
  onApplySuggestion?: () => void;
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
  suggestion = null,
  onApplySuggestion,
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
  const weaponTopology = getWeaponTopology(equippedWeapon);
  const slotLayout = useMemo(
    () => getSlotLayout(equippedWeapon),
    [equippedWeapon]
  );
  const isForkedFrame = weaponTopology?.kind === 'forked' && slotLayout.lanes.length >= 2;
  const splitSocketIndex =
    isForkedFrame && slotLayout.stem.length > 0
      ? slotLayout.stem[slotLayout.stem.length - 1]
      : null;

  const { isSplitActive, sharedModSlotSet } = useMemo(() => {
    const shared = new Set<number>();
    if (!isForkedFrame || splitSocketIndex === null) {
      return { isSplitActive: false, sharedModSlotSet: shared };
    }
    const splitMod =
      equippedWeapon.lockedSlots[splitSocketIndex] ?? openSlots[splitSocketIndex] ?? null;
    if (!splitMod || splitMod.kind !== 'trigger') {
      return { isSplitActive: false, sharedModSlotSet: shared };
    }
    // Check whether the stem has a preceding projectile before the split trigger (and no intervening trigger)
    let projIdxInStem = -1;
    for (let i = slotLayout.stem.length - 2; i >= 0; i -= 1) {
      const sIdx = slotLayout.stem[i];
      const mod = equippedWeapon.lockedSlots[sIdx] ?? openSlots[sIdx] ?? null;
      if (!mod) continue;
      if (mod.kind === 'projectile') {
        projIdxInStem = i;
        break;
      }
      if (mod.kind === 'trigger') {
        break;
      }
    }
    if (projIdxInStem < 0) {
      return { isSplitActive: false, sharedModSlotSet: shared };
    }
    for (let i = projIdxInStem + 1; i < slotLayout.stem.length - 1; i += 1) {
      const sIdx = slotLayout.stem[i];
      const mod = equippedWeapon.lockedSlots[sIdx] ?? openSlots[sIdx] ?? null;
      if (mod && mod.kind === 'modifier' && (mod.applyDirection ?? 'forward') === 'forward') {
        shared.add(sIdx);
      }
    }
    return { isSplitActive: true, sharedModSlotSet: shared };
  }, [equippedWeapon, openSlots, isForkedFrame, splitSocketIndex, slotLayout.stem]);

  const sharedModEfficiencyPct = weaponTopology
    ? Math.round((SHARED_STEM_MOD_EFFICIENCY[weaponTopology.laneCount] ?? 1) * 100)
    : 100;

  const linearSlotIndices = useMemo(
    () => Array.from({ length: slotCount }, (_, idx) => idx),
    [slotCount]
  );
  const effectiveRowWidth = isForkedFrame
    ? Math.max(slotLayout.stem.length, ...slotLayout.lanes.map((l) => l.length))
    : slotCount;
  const socketSizing: SocketSizing =
    effectiveRowWidth >= 9
      ? {
          diameter: 'w-[48px] h-[48px] sm:w-[50px] sm:h-[50px]',
          iconSize: 24,
          colClass: 'w-[84px] sm:w-[88px] lg:w-auto lg:flex-1 lg:max-w-[100px]',
          connectorMt: 'mt-[21px] sm:mt-[22px]',
          connectorW: 'w-2 sm:w-2.5',
        }
      : effectiveRowWidth >= 7
        ? {
            diameter: 'w-[54px] h-[54px] sm:w-[56px] sm:h-[56px]',
            iconSize: 28,
            colClass: 'w-[92px] sm:w-[98px] lg:w-auto lg:flex-1 lg:max-w-[112px]',
            connectorMt: 'mt-[24px] sm:mt-[25px]',
            connectorW: 'w-2.5 sm:w-3',
          }
        : {
            diameter: 'w-[62px] h-[62px] sm:w-[66px] sm:h-[66px]',
            iconSize: 34,
            colClass: 'w-[102px] sm:w-[112px]',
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
                className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1A120E]/90 border border-amber-500/45 text-[11px] font-semibold text-amber-300 whitespace-nowrap"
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
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2A0E46]/95 border border-purple-400 text-[11px] font-bold text-purple-100 shadow-[0_0_12px_rgba(168,85,247,0.5)]"
                  >
                    <AlertTriangle className="w-3 h-3 text-fuchsia-300 shrink-0" />
                    <span>
                      Void-Decay <span className="font-mono-tabular">-{voidDecay.totalDecayPct}% ({voidDecay.decayedSlotCount})</span>
                    </span>
                  </span>
                )}
                {isInspectingPreview && (
                  <span className="text-[11px] font-semibold text-[#F5C563]">
                    Preview
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#DFD1B8] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] mt-0.5">
                <span><span className="font-mono-tabular">{equippedWeapon.baseStats.damageMult.toFixed(2)}×</span> Dmg</span>
                <span aria-hidden="true" className="text-[#8B7351]">·</span>
                <span><span className="font-mono-tabular">{equippedWeapon.baseStats.cadenceMult.toFixed(2)}×</span> Fire Rate</span>
                <span aria-hidden="true" className="text-[#8B7351]">·</span>
                <span><span className="font-mono-tabular">{equippedWeapon.baseStats.velocityMult.toFixed(2)}×</span> Shot Spd</span>
                <span aria-hidden="true" className="text-[#8B7351]">·</span>
                <span
                  title="Shot-weighted effective critical strike chance across all compiled projectiles in this weapon."
                  className={
                    castPlan.overallCritChance > 0
                      ? 'text-[#FDE047] font-semibold'
                      : 'text-[#A6977E]'
                  }
                >
                  <span className="font-mono-tabular">{Math.round(castPlan.overallCritChance * 100)}%</span> Crit
                  {castPlan.overallCritChance > 0 && castPlan.overallCritMult > 1.76
                    ? <span className="font-mono-tabular">{` (${castPlan.overallCritMult.toFixed(2)}×)`}</span>
                    : ''}
                </span>
              </div>
              {equippedWeapon.specialtyName && (
                <div className="text-xs text-teal-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-snug mt-0.5">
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
                  <div className="text-xs text-emerald-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-snug mt-0.5">
                    <strong className="text-emerald-300">
                      Mythic · {MYTHIC_WEAPON_ASPECTS[equippedWeapon.mythicAspectId].name}
                    </strong>
                    <span className="text-[#D6EFE4] ml-1.5">
                      · {MYTHIC_WEAPON_ASPECTS[equippedWeapon.mythicAspectId].aspectSummary}
                    </span>
                  </div>
                )}
              {actEval && (
                <div className="text-xs text-[#E3D8C5] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-snug mt-0.5">
                  <Term id="build_rating">
                    {isEndlessDarkEval ? 'Depth' : `Act ${actEval.actNumber}`} rating
                  </Term>{' '}
                  <strong className={`font-mono-tabular ${TIER_TEXT_CLASSES[actEval.tier]}`}>
                    {actEval.tier}
                  </strong>{' '}
                  <span className="text-[#C7BA9F]">
                    · {actEval.verdictLabel}
                    <span className="text-[#B8AA8F]">
                      {' '}({describeBuildRating(actEval, isEndlessDarkEval)})
                    </span>
                    {showExtraDetails && (
                      <span className="font-mono-tabular">
                        {' '}· {actEval.singleTargetDps} DPS · ~{actEval.actBossTtkSec}s Boss
                      </span>
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>

          {showExtraDetails && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#EFE5D1] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              <span className="text-[#F5C563] font-mono-tabular font-bold">
                {(
                  castPlan.blocks.length / Math.max(0.05, castPlan.totalCycleDuration)
                ).toFixed(1)}
                /s
              </span>
              {castPlan.blocks.length > 1 && (
                <>
                  <span aria-hidden="true" className="text-[#8B7351]">·</span>
                  <span><span className="font-mono-tabular">{castPlan.totalCycleDuration.toFixed(2)}s</span> volley</span>
                </>
              )}
              <span aria-hidden="true" className="text-[#8B7351]">·</span>
              <span>Burst <span className="font-mono-tabular">~{castPlan.estimatedBurst}</span></span>
              {castPlan.maxDepth > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#8B7351]">·</span>
                  <span className="text-violet-300">Depth <span className="font-mono-tabular">{castPlan.maxDepth}/3</span></span>
                </>
              )}
            </div>
          )}
        </div>

        {/* ===================================================================
            COMPACT SINGLE-ROW ROUND SOCKETS OVER THE MOUNTED GUN BARREL
           =================================================================== */}
        <div className="relative z-10 px-3 sm:px-5 pt-2.5 pb-3.5 sm:pt-4 sm:pb-5">
          <div className="flex items-center justify-between gap-2 mb-2 text-xs text-[#E5D2AE] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <span className="inline-flex flex-wrap items-center gap-2">
              <Term id="cast_order">Fires left → right</Term>
              <Term id="socket_key">Reading the sockets</Term>
              {isForkedFrame && weaponTopology && (
                <>
                  <Term id="forked_frame">Forked Frame</Term>
                  <Term id="lane">{weaponTopology.laneCount} lanes</Term>
                </>
              )}
            </span>
            <span className="hidden sm:inline text-[#C9BA9F]">
              Click a socket to inspect &amp; swap, drag to reorder, or right-click to eject
            </span>
          </div>

          {isForkedFrame && weaponTopology ? (
            <div data-testid="forked-frame-layout" className="space-y-2.5">
              {/* Stem Row */}
              <div className="rounded-xl bg-[#16120D]/80 border border-[#D4A048]/30 px-3 pb-2 pt-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-[#F5C563]">
                  <span className="text-[11px] font-bold uppercase tracking-wider">Stem ({slotLayout.stem.length} sockets)</span>
                  <span className="text-[#C7B391]">
                    {isSplitActive
                      ? `Split Trigger active on Socket #${(splitSocketIndex ?? 0) + 1}`
                      : `Place a Trigger in Socket #${(splitSocketIndex ?? 0) + 1} to split lanes`}
                  </span>
                </div>
                <SlotRow
                  slotIndices={slotLayout.stem}
                  totalSlotCount={slotLayout.stem.length}
                  socketSizing={socketSizing}
                  equippedWeapon={equippedWeapon}
                  openSlots={openSlots}
                  castPlan={castPlan}
                  readOnly={readOnly}
                  selectedSlot={selectedSlot}
                  selectedCargoId={selectedCargoId}
                  activeOrbId={activeOrbId}
                  tutorialHighlightSlotIndex={tutorialHighlightSlotIndex}
                  firstDecayedSlotIndex={firstDecayedSlotIndex}
                  onSlotClick={onSlotClick}
                  onApplyOrbToSlot={onApplyOrbToSlot}
                  onDropOnSlot={onDropOnSlot}
                  onSetDragPayload={onSetDragPayload}
                  onUnequipSlot={onUnequipSlot}
                  onClearSelection={onClearSelection}
                  onHoverModule={onHoverModule}
                  sharedModSlotSet={sharedModSlotSet}
                  sharedModEfficiencyPct={sharedModEfficiencyPct}
                  splitTriggerSlotIndex={isSplitActive ? splitSocketIndex : null}
                  className="relative flex flex-nowrap items-start justify-start sm:justify-center overflow-x-auto pb-1 pt-5 hangar-scroll"
                />
              </div>

              {/* Visible Split Connector Bar */}
              <div
                data-testid="forked-split-connector"
                className={`flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg border text-xs ${
                  isSplitActive
                    ? 'bg-[#0E202A]/90 border-cyan-400/55 text-cyan-200'
                    : 'bg-[#1A1510]/85 border-[#9C8057]/45 text-[#CFC1A7]'
                }`}
              >
                <GitBranch className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isSplitActive
                    ? `Split Trigger ⇒ fires all ${weaponTopology.laneCount} lanes simultaneously`
                    : 'lanes continue in sequence'}
                </span>
              </div>

              {/* Stacked Lane Rows */}
              <div className="space-y-2">
                {slotLayout.lanes.map((laneSlots, laneIdx) => (
                  <div
                    key={laneIdx}
                    data-testid={`forked-lane-row-${laneIdx}`}
                    className={`rounded-xl border px-3 pb-2 pt-1.5 ${
                      isSplitActive
                        ? 'bg-[#12171D]/85 border-cyan-500/35'
                        : 'bg-[#15120E]/80 border-[#D4A048]/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`text-[11px] uppercase tracking-wider ${isSplitActive ? 'text-cyan-300 font-bold' : 'text-[#D8C7A8] font-semibold'}`}>
                        Lane {laneIdx + 1}
                      </span>
                      <span className="text-[#A8977D]">
                        <span className="font-mono-tabular">{laneSlots.length}</span> {laneSlots.length === 1 ? 'socket' : 'sockets'}
                      </span>
                    </div>
                    <SlotRow
                      slotIndices={laneSlots}
                      totalSlotCount={laneSlots.length}
                      socketSizing={socketSizing}
                      equippedWeapon={equippedWeapon}
                      openSlots={openSlots}
                      castPlan={castPlan}
                      readOnly={readOnly}
                      selectedSlot={selectedSlot}
                      selectedCargoId={selectedCargoId}
                      activeOrbId={activeOrbId}
                      tutorialHighlightSlotIndex={tutorialHighlightSlotIndex}
                      firstDecayedSlotIndex={firstDecayedSlotIndex}
                      onSlotClick={onSlotClick}
                      onApplyOrbToSlot={onApplyOrbToSlot}
                      onDropOnSlot={onDropOnSlot}
                      onSetDragPayload={onSetDragPayload}
                      onUnequipSlot={onUnequipSlot}
                      onClearSelection={onClearSelection}
                      onHoverModule={onHoverModule}
                      className="relative flex flex-nowrap items-start justify-start sm:justify-center overflow-x-auto pb-1 pt-5 hangar-scroll"
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Always ONE clean horizontal barrel rail (lg+ fits all 8–10 slots without wrapping; mobile scrolls smoothly) */
            <SlotRow
              slotIndices={linearSlotIndices}
              totalSlotCount={slotCount}
              socketSizing={socketSizing}
              equippedWeapon={equippedWeapon}
              openSlots={openSlots}
              castPlan={castPlan}
              readOnly={readOnly}
              selectedSlot={selectedSlot}
              selectedCargoId={selectedCargoId}
              activeOrbId={activeOrbId}
              tutorialHighlightSlotIndex={tutorialHighlightSlotIndex}
              firstDecayedSlotIndex={firstDecayedSlotIndex}
              onSlotClick={onSlotClick}
              onApplyOrbToSlot={onApplyOrbToSlot}
              onDropOnSlot={onDropOnSlot}
              onSetDragPayload={onSetDragPayload}
              onUnequipSlot={onUnequipSlot}
              onClearSelection={onClearSelection}
              onHoverModule={onHoverModule}
            />
          )}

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
                className="flex items-start gap-1.5 text-xs text-amber-300/95 leading-snug"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-[2px]" />
                <span>{issue}</span>
              </div>
            ))}

            {explainOpen && actEval && (
              <div
                id="hangar-explain-build"
                className="mt-1 px-3 py-2 rounded-lg bg-[#16120D]/95 border border-[#D4A048]/45 text-xs leading-snug text-[#E8DDC8] space-y-1"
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
                      className="text-xs text-[#CFC3AD] leading-snug"
                    >
                      {line}
                    </div>
                  ))}
                  {castPlan.warnings.map((w, i) => (
                    <div
                      key={`w-${i}`}
                      className="text-xs text-amber-300/85"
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
              className="text-xs text-[#B3A48D] italic"
            >
              Tip: hover or tap a socket or crate to see what it does.
            </div>
          ) : (
          <div
            data-testid="ordnance-module-inspector"
            className={`h-[114px] sm:h-[106px] overflow-y-auto hangar-scroll rounded-lg border px-3 py-2 transition-colors flex flex-col ${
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
                const inspectedLane =
                  inspectedSlotIndex !== null
                    ? castPlan.slotLane?.[inspectedSlotIndex]
                    : undefined;
                const inspectedDepth =
                  inspectedSlotIndex !== null
                    ? (castPlan.slotDepths[inspectedSlotIndex] ?? 0)
                    : 0;
                const isInspectedSplitTrigger =
                  isSplitActive &&
                  inspectedSlotIndex !== null &&
                  splitSocketIndex === inspectedSlotIndex &&
                  !inspectedUnused;
                const isInspectedSharedStem =
                  inspectedSlotIndex !== null &&
                  sharedModSlotSet.has(inspectedSlotIndex) &&
                  !inspectedUnused;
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
                        <span className="px-1.5 py-0.5 rounded bg-[#231B11] border border-[#D4A048]/45 text-[11px] font-semibold text-[#F5C563]">
                          Socket <span className="font-mono-tabular">#{inspectedSlotIndex + 1}</span>
                          {typeof inspectedLane === 'number' ? ` · Lane ${inspectedLane + 1}` : ''}
                          {isInspectedLocked ? ' · Riveted' : ''}
                        </span>
                      )}
                      {isInspectedSplitTrigger && (
                        <span className="px-1.5 py-0.5 rounded bg-[#14252E] border border-cyan-400/75 text-[11px] font-semibold text-cyan-200">
                          Split Trigger
                        </span>
                      )}
                      {isInspectedSharedStem && (
                        <span className="px-1.5 py-0.5 rounded bg-[#14252E] border border-cyan-400/60 text-[11px] font-semibold text-cyan-200">
                          All lanes <span className="font-mono-tabular">{sharedModEfficiencyPct}%</span>
                        </span>
                      )}
                      {inspectedDepth > 0 && !inspectedUnused && !isInspectedSharedStem && (
                        <span className="px-1.5 py-0.5 rounded bg-[#22152E] border border-violet-400/70 text-[11px] font-semibold text-violet-200">
                          Trigger <span className="font-mono-tabular">{inspectedDepth}</span>
                        </span>
                      )}
                      {inspectedSat && (
                        <span className="px-1.5 py-0.5 rounded bg-[#2C1B0B] border border-amber-400/60 text-[11px] font-semibold text-amber-200">
                          Overload <span className="font-mono-tabular">#{inspectedSat.ordinal} · {Math.round(inspectedSat.effectivenessMult * 100)}%</span> power
                        </span>
                      )}
                      <Term id={inspectedModule.kind}>
                        <span className={`text-xs font-semibold ${KIND_ACCENTS[inspectedModule.kind]}`}>
                          {KIND_LABELS[inspectedModule.kind]}
                        </span>
                      </Term>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs leading-snug">
                      <span className="font-semibold text-[#F1E8D6]">
                        <GlossaryText text={fmt.coreLines.join(' · ')} />
                      </span>
                      {fmt.bonusLines.length > 0 && (
                        <>
                          <span aria-hidden="true" className="text-[#6B5A42]">·</span>
                          <span className="text-emerald-300 font-medium">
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
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs leading-snug text-[#E5D7BE]">
                        <span className="text-[#C7B391] font-semibold">Compiled:</span>
                        <span>
                          <span className="font-mono-tabular">
                            {inspectedCompiledNode.count > 1
                              ? `${inspectedCompiledNode.count}× `
                              : ''}
                            {inspectedCompiledNode.damage}
                          </span>{' '}
                          dmg
                        </span>
                        <span aria-hidden="true" className="text-[#6B5A42]">·</span>
                        <span
                          className={
                            inspectedCompiledNode.critChance > 0
                              ? 'text-[#FDE047] font-semibold'
                              : 'text-[#A6977E]'
                          }
                        >
                          <span className="font-mono-tabular">{Math.round(inspectedCompiledNode.critChance * 100)}%</span> Crit
                          {inspectedCompiledNode.critChance > 0
                            ? <span className="font-mono-tabular">{` (${inspectedCompiledNode.critMult.toFixed(2)}×)`}</span>
                            : ''}
                        </span>
                        {inspectedCompiledNode.depth > 0 && (
                          <>
                            <span aria-hidden="true" className="text-[#6B5A42]">·</span>
                            <Term id="trigger_depth">
                              <span className="text-violet-300">
                                Launched by Trigger <span className="font-mono-tabular">{inspectedCompiledNode.depth}</span>
                                {showExtraDetails
                                  ? <span className="font-mono-tabular">{` (${inspectedCompiledNode.chainDamageMult.toFixed(2)}×)`}</span>
                                  : ''}
                              </span>
                            </Term>
                            {(inspectedCompiledNode.overloadMult ?? 1) < 0.97 && (
                              <span
                                className="text-amber-300"
                                title="This payload's combined boosts are past the Overload limit. Boosts beyond that still help, but less."
                              >
                                Overloaded: <span className="font-mono-tabular">{Math.round((inspectedCompiledNode.overloadMult ?? 1) * 100)}%</span> Dmg
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {(inspectedUnused || inspectedLag || inspectedSat) && (
                      <div
                        className={`text-xs leading-snug ${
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
              <div className="my-auto text-xs text-[#B3A48D]">
                Hover or tap any barrel socket or supply crate below to inspect its details.
              </div>
            )}
          </div>
          )}
        </div>
      </div>

      {/* Quiet Warm-Brass Low Wave-Clear Guidance Strip (gated by Build & Farming Guidance setting) */}
      {suggestion && onApplySuggestion && !isInspectingPreview && (
        <BuildSuggestionStrip
          key={suggestion.steps.map(describeSuggestionStep).join('|')}
          suggestion={suggestion}
          onApply={onApplySuggestion}
        />
      )}
      {clearGuidance && !suggestion && !isInspectingPreview && (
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
