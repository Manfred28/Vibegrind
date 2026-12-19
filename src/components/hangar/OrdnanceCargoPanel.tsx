import { Lock, Package, Unlock } from 'lucide-react';
import { useState } from 'react';
import { getModuleSalvageValue } from '../../game/bazaar';
import { CRAFT_ORB_META, validateOrbOnModule } from '../../game/craftOrbs';
import {
  CraftOrbId,
  ModuleItem,
  ModuleKind,
} from '../../game/types';
import { BrassScripIcon } from '../BrassScripIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemRarityBadge } from '../ItemRarityBadge';
import { ItemTypeIcon } from '../ItemTypeIcon';
import { GlossaryText, Term } from '../Term';
import {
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

interface OrdnanceCargoPanelProps {
  cargo: ModuleItem[];
  cargoFilter: 'all' | ModuleKind;
  onChangeFilter: (filter: 'all' | ModuleKind) => void;
  readOnly: boolean;
  selectedCargoId: string | null;
  activeOrbId?: CraftOrbId | null;
  tutorialHighlightModuleId?: string | null;
  onCargoClick: (mod: ModuleItem) => void;
  onApplyOrbToCargo?: (moduleId: string) => void;
  onToggleModuleLock?: (moduleId: string) => void;
  onScrapModule?: (moduleId: string) => void;
  onSetDragPayload: (payload: DragOrdnancePayload) => void;
  onHoverModule: (mod: ModuleItem | null) => void;
  /** Module kinds currently slotted on the bench (keeps their filter tab visible even with none crated). */
  slottedKinds?: ModuleKind[];
}

const CARGO_FILTER_KINDS: ModuleKind[] = ['projectile', 'modifier', 'multicast', 'trigger'];

export function OrdnanceCargoPanel({
  cargo,
  cargoFilter,
  onChangeFilter,
  readOnly,
  selectedCargoId,
  activeOrbId = null,
  tutorialHighlightModuleId = null,
  onCargoClick,
  onApplyOrbToCargo,
  onToggleModuleLock,
  onScrapModule,
  onSetDragPayload,
  onHoverModule,
  slottedKinds = [],
}: OrdnanceCargoPanelProps) {
  const [crateArtFailed, setCrateArtFailed] = useState(false);

  // Progressive disclosure: only show a filter tab once the player owns (crated or slotted)
  // at least one module of that kind. The active filter always stays visible.
  const visibleFilterKinds = CARGO_FILTER_KINDS.filter(
    (k) =>
      k === cargoFilter ||
      slottedKinds.includes(k) ||
      cargo.some((m) => m.kind === k)
  );
  const showFilterRow = visibleFilterKinds.length >= 2 || cargoFilter !== 'all';

  const filteredCargo =
    cargoFilter === 'all'
      ? cargo
      : cargo.filter((m) => m.kind === cargoFilter);

  const isModuleOrbActive =
    !readOnly && (activeOrbId === 'upgrade_mod' || activeOrbId === 'reroll_mod');
  const activeOrbMeta = activeOrbId ? CRAFT_ORB_META[activeOrbId] : null;

  return (
    <section className="space-y-2.5">
      {/* Open Cargo Header & Filter Row (no outer wrapper box) */}
      <div className="px-0.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-[#D4A048]" />
          <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#FAF2E2] tracking-wide drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            Ordnance Supply Crates
          </h3>
          <span className="text-xs font-mono-tabular text-[#C2AE8E]">
            {cargo.length} crated
          </span>
        </div>

        {showFilterRow && (
        <div
          data-tutorial-target="hangar-cargo-filters"
          className="flex flex-wrap items-center gap-1.5 max-w-full"
        >
          {(['all', ...visibleFilterKinds] as const).map(
            (f) => (
              <button
                key={f}
                type="button"
                onClick={() => onChangeFilter(f)}
                className={`min-h-[38px] sm:min-h-[32px] px-3 py-1.5 sm:px-2.5 sm:py-1 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1 border ${
                  cargoFilter === f
                    ? 'bg-gradient-to-b from-[#F0C872] to-[#C28D33] border-[#FAE1A4] text-[#160E05] shadow-sm'
                    : 'bg-[#16110C]/85 border-[#5B4326]/65 text-[#C8B99F] hover:border-[#D4A048] hover:text-[#FAF2E2]'
                }`}
              >
                {f !== 'all' && (
                  <ItemTypeIcon
                    type={f}
                    className="w-3 h-3"
                    inheritColor={cargoFilter === f}
                  />
                )}
                <span>{f === 'all' ? 'All' : `${KIND_LABELS[f]}s`}</span>
              </button>
            )
          )}
        </div>
        )}
      </div>

      {/* Individual Painted Wooden Supply Crates */}
      {filteredCargo.length === 0 ? (
        <div className="py-7 text-center text-xs text-[#A8987F] rounded-xl border border-dashed border-[#5B4429]/65 bg-[#120E0A]/65">
          No crated modules here yet. Clear stages to haul back fresh ordnance drops.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredCargo.map((mod) => {
            const kindStyle = MODULE_KIND_RING_STYLES[mod.kind];
            const isSelected = selectedCargoId === mod.id;
            const isTutorialTarget =
              !readOnly &&
              !isModuleOrbActive &&
              tutorialHighlightModuleId === mod.id;
            const formatted = formatModuleStatLines(mod);
            const orbValidation =
              isModuleOrbActive && activeOrbId
                ? validateOrbOnModule(activeOrbId, mod)
                : null;
            const isValidOrbTarget = Boolean(orbValidation?.valid);

            return (
              <div
                key={mod.id}
                data-tutorial-target={
                  isTutorialTarget ? 'ordnance-tutorial-module' : undefined
                }
                draggable={!readOnly && !isModuleOrbActive}
                onDragStart={() =>
                  onSetDragPayload({ source: 'cargo', moduleId: mod.id })
                }
                onClick={() => {
                  if (isModuleOrbActive && onApplyOrbToCargo) {
                    onApplyOrbToCargo(mod.id);
                    return;
                  }
                  onCargoClick(mod);
                }}
                onMouseEnter={() => onHoverModule(mod)}
                onMouseLeave={() => onHoverModule(null)}
                className={`group relative rounded-lg border-2 overflow-hidden flex flex-col justify-between transition-all shadow-[0_6px_14px_rgba(0,0,0,0.55)] ${
                  isModuleOrbActive
                    ? isValidOrbTarget && activeOrbMeta
                      ? `${activeOrbMeta.borderClass} ring-2 ring-purple-300/70 cursor-pointer`
                      : 'border-[#2E241A] opacity-40 cursor-not-allowed'
                    : isTutorialTarget
                      ? 'border-[#FDE047] ring-2 ring-[#F5B041]/90 shadow-[0_0_16px_rgba(245,176,65,0.5)] cursor-pointer'
                      : isSelected
                        ? 'border-[#FDE047] ring-1 ring-[#F5B041] cursor-pointer'
                        : `${kindStyle.crateEdgeClass} hover:brightness-110 hover:shadow-[0_8px_18px_rgba(0,0,0,0.68)] cursor-pointer`
                } ${readOnly ? 'opacity-90' : ''}`}
              >
                {/* Painted Wooden Ordnance Crate Front Elevation Art */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#23170D]">
                  {!crateArtFailed && (
                    <img
                      src={HANGAR_ASSETS.crateOrdnance}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      onError={() => setCrateArtFailed(true)}
                      className="w-full h-full object-cover object-center scale-[1.06] opacity-80 group-hover:opacity-92 transition-opacity"
                    />
                  )}
                  {/* Soft dark stencil scrim strictly over center wood plank for crisp text contrast */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-b from-[#170F08]/72 via-[#120C07]/76 to-[#0E0905]/86"
                  />
                </div>

                {/* Component-Type Colored Stencil Side Strip */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-0 top-2 bottom-2 w-[3.5px] rounded-r ${kindStyle.dotBgClass} opacity-90`}
                />

                {isTutorialTarget && (
                  <span className="pointer-events-none absolute top-1 right-2 z-20 px-2 py-0.5 rounded bg-[#F5B041] text-[#140D05] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                    1. Click Crate
                  </span>
                )}

                <div className="relative z-10 px-3.5 py-2.5 flex flex-col justify-between gap-2">
                  {/* Header: Icon + Name + iLvl / Kind / Rarity + Lock/Salvage */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div className="shrink-0 mt-0.5">
                        <ModuleIcon module={mod} size={28} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] sm:text-xs font-semibold leading-snug text-[#FAF2E2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] break-words">
                          {mod.name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] leading-none">
                          <Term id="ilvl" plain>
                            <ItemLevelBadge level={mod.itemLevel} size="xs" />
                          </Term>
                          <Term id="rarity" plain>
                            <ItemRarityBadge rarity={mod.rarity} size="xs" />
                          </Term>
                          <Term id={mod.kind}>
                            <span className={`font-semibold ${KIND_ACCENTS[mod.kind]}`}>
                              {KIND_LABELS[mod.kind]}
                            </span>
                          </Term>
                          {mod.mythicAspectId && (
                            <>
                              <span aria-hidden="true" className="text-[#78654C]">·</span>
                              <span className="font-mono-tabular font-semibold text-emerald-300">
                                Unique
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {!readOnly &&
                      !isModuleOrbActive &&
                      (onToggleModuleLock || onScrapModule) && (
                        <div className="shrink-0 flex items-center gap-1">
                          {onToggleModuleLock && (
                            <button
                              type="button"
                              aria-pressed={Boolean(mod.locked)}
                              aria-label={
                                mod.locked
                                  ? `Unlock ${mod.name} to allow salvage`
                                  : `Lock ${mod.name} to protect from salvage`
                              }
                              title={
                                mod.locked
                                  ? 'Locked — protected from salvage (click to unlock)'
                                  : 'Lock to protect from salvage'
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleModuleLock(mod.id);
                              }}
                              className={`min-h-[38px] min-w-[38px] sm:min-h-[30px] sm:min-w-[30px] rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer ${
                                mod.locked
                                  ? 'bg-[#33230F]/95 border-[#F5B041]/85 text-[#FDE047]'
                                  : 'bg-[#140F0B]/85 border-[#594429] text-[#A8967B] hover:border-[#D4A048] hover:text-[#F5C563]'
                              }`}
                            >
                              {mod.locked ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : (
                                <Unlock className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          {onScrapModule && !mod.locked && (
                            <button
                              type="button"
                              aria-label={`Salvage ${mod.name} for ${getModuleSalvageValue(mod)} Brass Scrip`}
                              title={`Salvage for +${getModuleSalvageValue(mod)} Brass Scrip`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onHoverModule(null);
                                onScrapModule(mod.id);
                              }}
                              className="min-h-[38px] sm:min-h-[30px] px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-md bg-[#1F160D]/90 hover:bg-[#332412] border border-[#9E7539]/70 hover:border-[#FDE047] text-[10.5px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <BrassScripIcon size={11} />
                              <span>+{getModuleSalvageValue(mod)}</span>
                            </button>
                          )}
                        </div>
                      )}
                  </div>

                  {/* Stenciled Stats on Crate Plank */}
                  <div className="space-y-0.5 pt-1.5 border-t border-[#D4A048]/22">
                    <div className="text-[11px] font-mono-tabular text-[#EAE0CE] leading-snug">
                      <GlossaryText text={formatted.coreLines.join(' · ')} />
                    </div>
                    {formatted.bonusLines.length > 0 && (
                      <div className="text-[10.5px] font-mono-tabular text-emerald-300 leading-snug">
                        Bonus: {formatted.bonusLines.join(' · ')}
                      </div>
                    )}
                    {orbValidation && activeOrbMeta && (
                      <div
                        className={`pt-0.5 text-[10.5px] font-mono-tabular font-semibold ${
                          orbValidation.valid
                            ? activeOrbMeta.textClass
                            : 'text-[#94A3B8]'
                        }`}
                      >
                        {orbValidation.valid
                          ? orbValidation.preview
                          : orbValidation.reason}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
