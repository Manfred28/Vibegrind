import { getModuleSalvageValue } from '../../game/bazaar';
import { ModuleItem, ModuleKind, RARITY_META } from '../../game/types';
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
  tutorialHighlightModuleId?: string | null;
  onCargoClick: (mod: ModuleItem) => void;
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
  tutorialHighlightModuleId = null,
  onCargoClick,
  onScrapModule,
  onSetDragPayload,
  onHoverModule,
}: OrdnanceCargoPanelProps) {
  const filteredCargo =
    cargoFilter === 'all'
      ? cargo
      : cargo.filter((m) => m.kind === cargoFilter);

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

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0E131D] border border-[#252D3D]">
          {(['all', 'projectile', 'modifier', 'multicast', 'trigger'] as const).map(
            (f) => (
              <button
                key={f}
                type="button"
                onClick={() => onChangeFilter(f)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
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
            const isTutorialTarget = !readOnly && tutorialHighlightModuleId === mod.id;
            const formatted = formatModuleStatLines(mod);
            return (
              <div
                key={mod.id}
                draggable={!readOnly}
                onDragStart={() =>
                  onSetDragPayload({ source: 'cargo', moduleId: mod.id })
                }
                onClick={() => onCargoClick(mod)}
                onMouseEnter={() => onHoverModule(mod)}
                onMouseLeave={() => onHoverModule(null)}
                className={`relative px-3 py-2.5 rounded-lg border flex flex-col justify-between gap-1.5 transition-all ${
                  isTutorialTarget
                    ? 'bg-sky-950/35 border-sky-400 ring-2 ring-sky-400/85 shadow-[0_0_16px_rgba(56,189,248,0.4)]'
                    : isSelected
                      ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041]'
                      : `bg-[#151B27] ${meta.borderClass} hover:border-[#F5B041]/80`
                } ${readOnly ? 'opacity-90 cursor-pointer' : 'cursor-pointer'}`}
              >
                {isTutorialTarget && (
                  <span className="pointer-events-none absolute -top-2.5 right-2.5 z-10 px-2 py-0.5 rounded bg-sky-400 text-[#07131E] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md animate-pulse">
                    1. Click Module
                  </span>
                )}
                {/* Compact single-line header */}
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <ModuleIcon module={mod} size={26} />
                    <span
                      className={`text-xs font-semibold truncate ${
                        mod.rarity === 'standard' ? 'text-[#F4EFE6]' : meta.textClass
                      }`}
                    >
                      {mod.name}
                    </span>
                    <ItemLevelBadge level={mod.itemLevel} size="xs" />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[10px]">
                    <span className={KIND_ACCENTS[mod.kind]}>
                      {KIND_LABELS[mod.kind]}
                    </span>
                    <span aria-hidden="true" className="text-[#475569]">·</span>
                    <span className={meta.textClass}>{meta.label}</span>
                    {!readOnly && onScrapModule && (
                      <button
                        type="button"
                        aria-label={`Salvage ${mod.name} for ${getModuleSalvageValue(mod)} Brass Scrip`}
                        title={`Salvage for +${getModuleSalvageValue(mod)} Brass Scrip`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onHoverModule(null);
                          onScrapModule(mod.id);
                        }}
                        className="px-1.5 py-0.5 rounded bg-[#1E1911] hover:bg-[#312512] border border-[#D4A048]/40 hover:border-[#FDE047] text-[10px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-0.5 transition-colors cursor-pointer"
                      >
                        <BrassScripIcon size={10} />
                        <span>+{getModuleSalvageValue(mod)}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Always-visible full core & rolled bonus stats */}
                <div className="space-y-0.5 pt-1 border-t border-[#222B3B]/80">
                  <div className="text-[11px] font-mono-tabular text-[#CBD5E1] leading-snug">
                    {formatted.coreLines.join(' · ')}
                  </div>
                  {formatted.bonusLines.length > 0 && (
                    <div className="text-[10px] font-mono-tabular text-emerald-300 leading-snug">
                      {formatted.bonusLines.join(' · ')}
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
