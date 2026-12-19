import { Check, Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { MASTERWORK_GLYPH } from '../../../game/defenseCatalog';
import type { ForgeAffixRecord, Rarity } from '../../../game/types';
import { RARITY_META } from '../../../game/types';
import { ItemLevelBadge } from '../../ItemLevelBadge';
import { ItemRarityBadge } from '../../ItemRarityBadge';

export interface AffixChip {
  stat: string;
  label: string;
  /** Shown as Masterwork (gold seal). */
  masterwork?: boolean;
  disabledReason?: string;
}

/** Row of selectable affix chips (single choice). */
export function AffixChipRow({
  title,
  chips,
  selected,
  onSelect,
  accentClass = 'border-amber-300 bg-amber-950/50 ring-1 ring-amber-300/60',
  allowNone = false,
  noneLabel = 'None',
}: {
  title: string;
  chips: AffixChip[];
  selected: string | null;
  onSelect: (stat: string | null) => void;
  accentClass?: string;
  allowNone?: boolean;
  noneLabel?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-semibold text-[#F6D58B]">{title}</div>
      <div className="flex flex-wrap gap-1.5">
        {allowNone && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className={`min-h-[34px] px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
              selected === null ? accentClass + ' text-[#FAF2E2]' : 'border-[#4A3822] bg-[#141A26] text-[#CBD5E1] hover:border-[#D4A048]/60'
            }`}
          >
            {noneLabel}
          </button>
        )}
        {chips.map((chip) => {
          const isSel = selected === chip.stat;
          const disabled = Boolean(chip.disabledReason);
          return (
            <button
              key={chip.stat}
              type="button"
              disabled={disabled}
              title={chip.disabledReason}
              onClick={() => onSelect(chip.stat)}
              className={`min-h-[34px] px-2.5 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 ${
                disabled
                  ? 'border-[#2A2A2A] bg-[#111316] text-[#6E6A63] cursor-not-allowed'
                  : isSel
                    ? accentClass + ' text-[#FAF2E2] cursor-pointer'
                    : 'border-[#4A3822] bg-[#141A26] text-[#E2D6BF] hover:border-[#D4A048]/60 cursor-pointer'
              }`}
            >
              {chip.masterwork && <MasterworkSeal />}
              <span>{chip.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Small gold Winghound Seal glyph marking a Masterwork affix or weapon. */
export function MasterworkSeal({ className = '' }: { className?: string }) {
  return (
    <span
      aria-label="Masterwork"
      title="Masterwork"
      className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-gradient-to-b from-[#FDE68A] to-[#B7791F] text-[#2A1A05] text-[9px] leading-none font-bold shadow-[0_0_6px_rgba(253,230,138,0.6)] ${className}`}
    >
      {MASTERWORK_GLYPH}
    </span>
  );
}

export interface DonorEntry {
  id: string;
  name: string;
  rarity: Rarity;
  itemLevel: number;
  sub: string;
  icon: ReactNode;
  disabledReason?: string;
  locked?: boolean;
}

/** Donor picker for Graft Torch / Infusion Core (Salvage Locked items can't be donors). */
export function DonorList({
  title,
  emptyText,
  entries,
  selectedId,
  onSelect,
  selectedLabel = 'Donor',
}: {
  title: string;
  emptyText: string;
  entries: DonorEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Badge on the chosen row ("Donor" for Graft/Infusion, "Selected" elsewhere). */
  selectedLabel?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold text-[#F6D58B]">{title}</div>
      {entries.length === 0 ? (
        <div className="px-3 py-3 rounded-lg bg-[#111622]/90 border border-[#222B3D] text-center text-[11px] text-[#9AA5B8]">
          {emptyText}
        </div>
      ) : (
        <div className="space-y-1 max-h-[168px] overflow-y-auto pr-1 hangar-scroll">
          {entries.map((d) => {
            const chosen = selectedId === d.id;
            const disabled = Boolean(d.disabledReason);
            return (
              <button
                key={d.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelect(d.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 ${
                  disabled
                    ? 'bg-[#10141F]/90 border-[#1F2736] opacity-60 cursor-not-allowed'
                    : chosen
                      ? 'bg-[#2A1416]/90 border-rose-300 ring-1 ring-rose-300/60 cursor-pointer'
                      : 'bg-[#141A26]/90 border-[#293449] hover:border-rose-300/60 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {d.icon}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-xs font-semibold truncate ${RARITY_META[d.rarity].textClass}`}>{d.name}</span>
                      <ItemLevelBadge level={d.itemLevel} size="xs" />
                      <ItemRarityBadge rarity={d.rarity} size="xs" />
                      {d.locked && <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />}
                    </div>
                    <div className="text-[10.5px] text-[#9AA5B8] truncate">{d.sub}</div>
                  </div>
                </div>
                <span className="text-[10.5px] font-mono-tabular text-[#9AA5B8] shrink-0">
                  {d.disabledReason ?? (chosen ? selectedLabel : '')}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Calibrator choice: current setting beside three candidates. The tools are already spent, so
 * the player picks one (or keeps current) and confirms; the choice persists across reloads.
 */
export function CalibrationChoicePanel({
  itemName,
  current,
  candidates,
  heldStats,
  masterworkStat,
  onResolve,
  readOnly,
}: {
  itemName: string;
  current: ForgeAffixRecord[];
  candidates: ForgeAffixRecord[][];
  heldStats: string[];
  masterworkStat?: string;
  onResolve: (choice: number | 'keep') => void;
  readOnly: boolean;
}) {
  const [picked, setPicked] = useState<number | 'keep' | null>(null);
  const columns: Array<{ key: number | 'keep'; title: string; affixes: ForgeAffixRecord[] }> = [
    { key: 'keep', title: 'Keep current', affixes: current },
    ...candidates.map((c, i) => ({ key: i as number | 'keep', title: `Setting ${i + 1}`, affixes: c })),
  ];
  return (
    <section
      aria-label="Calibrator choice"
      className="rounded-xl border border-amber-300/70 bg-gradient-to-b from-[#241808]/95 to-[#140E07]/95 p-3 sm:p-3.5 space-y-2.5 shadow-[0_0_18px_rgba(245,158,11,0.18)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-amber-200">Calibrator on the bench · {itemName}</h3>
        <span className="text-[11px] text-[#C7B79C]">
          Pick one setting or keep what you have. The Calibrator is already spent.
        </span>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {columns.map((col) => {
          const isPicked = picked === col.key;
          return (
            <button
              key={String(col.key)}
              type="button"
              onClick={() => setPicked(col.key)}
              className={`text-left p-2 rounded-lg border min-h-[92px] cursor-pointer transition-colors ${
                isPicked
                  ? 'bg-amber-950/60 border-amber-300 ring-1 ring-amber-300/60'
                  : col.key === 'keep'
                    ? 'bg-[#141A26]/90 border-[#3A4560] hover:border-amber-300/60'
                    : 'bg-[#1A140C]/90 border-[#5B4326] hover:border-amber-300/60'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-[#FAF2E2]">{col.title}</span>
                {isPicked && <Check className="w-3.5 h-3.5 text-amber-300" />}
              </div>
              <ul className="mt-1 space-y-0.5">
                {col.affixes.map((a) => (
                  <li
                    key={`${col.key}-${a.stat}`}
                    className={`text-[11px] leading-snug inline-flex items-center gap-1 w-full ${
                      heldStats.includes(a.stat) ? 'text-sky-200' : 'text-amber-100'
                    }`}
                  >
                    {a.stat === masterworkStat && <MasterworkSeal />}
                    <span>{a.label}</span>
                    {heldStats.includes(a.stat) && col.key !== 'keep' && (
                      <span className="text-[9.5px] font-mono-tabular text-sky-300/90">held</span>
                    )}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        disabled={picked === null || readOnly}
        onClick={() => picked !== null && onResolve(picked)}
        className={`w-full min-h-[42px] rounded-lg text-sm font-bold ${
          picked === null || readOnly
            ? 'bg-[#1A1A20]/90 text-[#736D65] border border-[#35302B] cursor-not-allowed'
            : 'wh-btn-brass cursor-pointer'
        }`}
      >
        {picked === null ? 'Choose a setting' : picked === 'keep' ? 'Keep current setting' : `Take setting ${picked + 1}`}
      </button>
    </section>
  );
}
