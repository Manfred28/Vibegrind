import { Lock, Unlock } from 'lucide-react';
import { getModuleSalvageValue } from '../../game/bazaar';
import { CRAFT_ORB_META, validateOrbOnModule } from '../../game/craftOrbs';
import {
  CraftOrbId,
  ModuleItem,
  ModuleKind,
  RARITY_META,
} from '../../game/types';
import { BrassScripIcon } from '../BrassScripIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemTypeIcon } from '../ItemTypeIcon';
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
}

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
}: OrdnanceCargoPanelProps) {
  const filteredCargo =
    cargoFilter === 'all'
      ? cargo
      : cargo.filter((m) => m.kind === cargoFilter);

  const isModuleOrbActive =
    !readOnly && (activeOrbId === 'upgrade_mod' || activeOrbId === 'reroll_mod');
  const activeOrbMeta = activeOrbId ? CRAFT_ORB_META[activeOrbId] : null;

  return (
    <section className="pt-5 border-t border-[#222A3A]">
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
        <div className="flex items-center gap-2">
          <ItemTypeIcon type="module" className="w-4 h-4" />
          <h3 className="text-sm font-semibold text-[#F4EFE6]">Cargo</h3>
          <span className="text-xs font-mono-tabular text-[#64748B]">
            {cargo.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0E131D] border border-[#252D3D] max-w-full">
          {(['all', 'projectile', 'modifier', 'multicast', 'trigger'] as const).map(
            (f) => (
              <button
                key={f}
                type="button"
                onClick={() => onChangeFilter(f)}
                className={`px-2 sm:px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1 ${
                  cargoFilter === f
                    ? 'bg-[#D4A048] text-[#0B111E]'
                    : 'text-[#9AA5B8] hover:text-[#F4EFE6]'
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
      </div>

      {filteredCargo.length === 0 ? (
        <div className="py-6 text-center text-xs text-[#64748B] rounded-lg border border-dashed border-[#262F40]">
          No banked modules yet. Clear stages to collect ordnance drops.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredCargo.map((mod) => {
            const meta = RARITY_META[mod.rarity];
            const isSelected = selectedCargoId === mod.id;
            const isTutorialTarget =
              !readOnly && !isModuleOrbActive && tutorialHighlightModuleId === mod.id;
            const formatted = formatModuleStatLines(mod);
            const orbValidation =
              isModuleOrbActive && activeOrbId
                ? validateOrbOnModule(activeOrbId, mod)
                : null;
            const isValidOrbTarget = Boolean(orbValidation?.valid);

            return (
              <div
                key={mod.id}
                data-tutorial-target={isTutorialTarget ? 'ordnance-tutorial-module' : undefined}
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
                className={`relative px-3 py-2.5 rounded-lg border flex flex-col justify-between gap-2 transition-all ${
                  isModuleOrbActive
                    ? isValidOrbTarget && activeOrbMeta
                      ? `${activeOrbMeta.bgClass} ${activeOrbMeta.borderClass} ring-2 ring-purple-300/70 cursor-pointer`
                      : 'bg-[#111521] border-[#232B3C] opacity-40 cursor-not-allowed'
                    : isTutorialTarget
                      ? 'bg-sky-950/35 border-sky-400 ring-2 ring-sky-400/85 shadow-[0_0_16px_rgba(56,189,248,0.4)] cursor-pointer'
                      : isSelected
                        ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041] cursor-pointer'
                        : `bg-[#151B27] ${meta.borderClass} hover:border-[#F5B041]/80 cursor-pointer`
                } ${readOnly ? 'opacity-90' : ''}`}
              >
                {isTutorialTarget && (
                  <span className="pointer-events-none absolute -top-2.5 right-2.5 z-10 px-2 py-0.5 rounded bg-sky-400 text-[#07131E] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                    1. Click Module
                  </span>
                )}
                {/* Two-row header: Line 1 = Full Name + Scrap; Line 2 = iLvl · Kind · Rarity */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="shrink-0 mt-0.5">
                      <ModuleIcon module={mod} size={28} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[13px] sm:text-xs font-semibold leading-snug break-words ${
                          mod.rarity === 'standard' ? 'text-[#F4EFE6]' : meta.textClass
                        }`}
                      >
                        {mod.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] leading-none">
                        <ItemLevelBadge level={mod.itemLevel} size="xs" />
                        <span className={KIND_ACCENTS[mod.kind]}>
                          {KIND_LABELS[mod.kind]}
                        </span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span className={meta.textClass}>{meta.label}</span>
                      </div>
                    </div>
                  </div>

                  {!readOnly && !isModuleOrbActive && (onToggleModuleLock || onScrapModule) && (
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
                          className={`min-h-[28px] w-[28px] rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                            mod.locked
                              ? 'bg-[#2C210F] border-[#F5B041]/80 text-[#FDE047] hover:bg-[#3A2B13]'
                              : 'bg-[#121723] border-[#2C3549] text-[#64748B] hover:border-[#D4A048]/60 hover:text-[#E5C17B]'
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
                          className="min-h-[28px] px-2 py-1 rounded bg-[#1E1911] hover:bg-[#312512] border border-[#D4A048]/40 hover:border-[#FDE047] text-[10.5px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <BrassScripIcon size={11} />
                          <span>+{getModuleSalvageValue(mod)}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Always-visible full core & rolled bonus stats */}
                <div className="space-y-0.5 pt-1.5 border-t border-[#222B3B]/80">
                  <div className="text-[11px] font-mono-tabular text-[#CBD5E1] leading-snug">
                    {formatted.coreLines.join(' · ')}
                  </div>
                  {formatted.bonusLines.length > 0 && (
                    <div className="text-[10.5px] font-mono-tabular text-emerald-300 leading-snug">
                      {formatted.bonusLines.join(' · ')}
                    </div>
                  )}
                  {orbValidation && activeOrbMeta && (
                    <div
                      className={`pt-1 text-[10.5px] font-mono-tabular font-semibold ${
                        orbValidation.valid ? activeOrbMeta.textClass : 'text-[#94A3B8]'
                      }`}
                    >
                      {orbValidation.valid ? orbValidation.preview : orbValidation.reason}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
