import { X } from 'lucide-react';
import {
  CRAFT_ORB_META,
  CRAFT_ORB_ORDER,
  getTotalCraftOrbCount,
} from '../../game/craftOrbs';
import type { CraftOrbId, CraftOrbInventory } from '../../game/types';
import { CraftOrbIcon } from '../CraftOrbIcon';

export interface CraftFeedback {
  ok: boolean;
  message: string;
}

interface CraftOrbsTrayProps {
  craftOrbs: CraftOrbInventory;
  activeOrbId: CraftOrbId | null;
  readOnly: boolean;
  showOrbTutorial?: boolean;
  onDismissOrbTutorial?: () => void;
  onSelectOrb: (orbId: CraftOrbId | null) => void;
  craftFeedback?: CraftFeedback | null;
  onDismissFeedback?: () => void;
}

export function CraftOrbsTray({
  craftOrbs,
  activeOrbId,
  readOnly,
  showOrbTutorial = false,
  onDismissOrbTutorial,
  onSelectOrb,
  craftFeedback = null,
  onDismissFeedback,
}: CraftOrbsTrayProps) {
  const totalOrbs = getTotalCraftOrbCount(craftOrbs);
  if (totalOrbs === 0 && !activeOrbId && !craftFeedback) {
    return null;
  }

  const activeMeta = activeOrbId ? CRAFT_ORB_META[activeOrbId] : null;

  return (
    <section className="space-y-2.5">
      {/* Scripted First-Orb Tutorial Banner */}
      {showOrbTutorial && !readOnly && totalOrbs > 0 && (
        <div className="px-3.5 py-2.5 rounded-lg bg-[#151428] border border-purple-400/55 text-xs text-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 flex items-center gap-2.5">
            <CraftOrbIcon
              orbId={activeOrbId ?? 'upgrade_mod'}
              className="w-6 h-6 shrink-0"
            />
            <div className="min-w-0 leading-snug">
              <span className="font-semibold text-purple-300 mr-1.5">
                Craft Orb Briefing:
              </span>
              {activeMeta ? (
                <span>
                  Click any highlighted target below to apply{' '}
                  <strong className={activeMeta.textClass}>{activeMeta.name}</strong>!
                </span>
              ) : (
                <span>
                  Click{' '}
                  <strong className="text-sky-300">
                    {craftOrbs.upgrade_mod > 0 ? 'Temper Forge' : 'any Craft Orb'}
                  </strong>{' '}
                  below, then click a module in your Chain or Cargo to permanently upgrade it.
                </span>
              )}
            </div>
          </div>
          {onDismissOrbTutorial && (
            <button
              type="button"
              onClick={onDismissOrbTutorial}
              className="shrink-0 px-2.5 py-1 rounded bg-[#211E3A] hover:bg-[#2C274D] border border-purple-400/45 text-[11px] font-semibold text-purple-200 cursor-pointer whitespace-nowrap"
            >
              Got it
            </button>
          )}
        </div>
      )}

      {/* Craft Orbs Workbench Strip */}
      <div className="rounded-lg bg-[#0E121D] border border-purple-400/35 p-3 space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#F4EFE6]">Craft Orbs</h3>
            <span className="text-xs font-mono-tabular text-purple-300">
              {totalOrbs} banked
            </span>
          </div>
          <span className="text-[11px] text-[#9AA5B8]">
            {readOnly
              ? 'Crafting disabled during locked flight'
              : 'Click an orb, then click a weapon or module to forge'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {CRAFT_ORB_ORDER.map((orbId) => {
            const meta = CRAFT_ORB_META[orbId];
            const count = craftOrbs[orbId] ?? 0;
            const isSelected = activeOrbId === orbId;
            const disabled = readOnly || count <= 0;
            const isTutorialOrb =
              showOrbTutorial &&
              !readOnly &&
              !activeOrbId &&
              ((craftOrbs.upgrade_mod > 0 && orbId === 'upgrade_mod') ||
                (craftOrbs.upgrade_mod === 0 && count > 0));

            return (
              <button
                key={orbId}
                type="button"
                disabled={disabled}
                title={meta.shortRule}
                onClick={() => onSelectOrb(isSelected ? null : orbId)}
                className={`relative text-left px-2.5 py-2 rounded-lg border transition-all flex items-center gap-2 min-w-0 ${
                  isSelected
                    ? `${meta.bgClass} ${meta.borderClass} ring-2 ring-purple-300/75 cursor-pointer`
                    : isTutorialOrb
                      ? `${meta.bgClass} border-sky-400 ring-2 ring-sky-400/75 cursor-pointer`
                      : count > 0 && !readOnly
                        ? `bg-[#151A28] ${meta.borderClass} hover:bg-[#1C2336] cursor-pointer`
                        : 'bg-[#10141F] border-[#222A3A] opacity-45 cursor-not-allowed'
                }`}
              >
                {isTutorialOrb && (
                  <span className="pointer-events-none absolute -top-2.5 right-1.5 z-10 px-1.5 py-0.5 rounded bg-sky-400 text-[#07131E] text-[8.5px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow animate-pulse">
                    1. Click Orb
                  </span>
                )}
                <CraftOrbIcon orbId={orbId} className="w-7 h-7 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-[11px] font-semibold truncate ${
                        count > 0 ? meta.textClass : 'text-[#9AA5B8]'
                      }`}
                    >
                      {meta.name}
                    </span>
                    <span className="font-mono-tabular text-[11px] font-bold text-[#F4EFE6] shrink-0">
                      ×{count}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#9AA5B8] truncate mt-0.5">
                    {meta.shortName}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Targeting Guidance Strip */}
        {activeMeta && !readOnly && (
          <div
            className={`px-3 py-2 rounded-md border flex flex-wrap items-center justify-between gap-2 text-xs ${activeMeta.bgClass} ${activeMeta.borderClass}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <CraftOrbIcon orbId={activeMeta.id} className="w-5 h-5 shrink-0" />
              <span className="text-[#F4EFE6] leading-snug">
                <strong className={activeMeta.textClass}>{activeMeta.name}:</strong>{' '}
                {activeMeta.targetingHint}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectOrb(null)}
              className="min-h-[30px] px-2.5 py-1 rounded bg-[#0E131D] hover:bg-[#192234] border border-[#334155] text-[11px] font-semibold text-[#CBD5E1] cursor-pointer whitespace-nowrap"
            >
              Cancel (Esc)
            </button>
          </div>
        )}

        {/* Last Craft Outcome Feedback */}
        {craftFeedback && (
          <div
            className={`px-3 py-1.5 rounded-md border flex items-center justify-between gap-2 text-xs ${
              craftFeedback.ok
                ? 'bg-emerald-950/45 border-emerald-400/50 text-emerald-200'
                : 'bg-rose-950/45 border-rose-500/50 text-rose-200'
            }`}
          >
            <span className="leading-snug">{craftFeedback.message}</span>
            {onDismissFeedback && (
              <button
                type="button"
                aria-label="Dismiss crafting message"
                onClick={onDismissFeedback}
                className="p-0.5 text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
