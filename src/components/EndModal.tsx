import { ArrowRight, Map, PackageCheck, RotateCcw, Wrench } from 'lucide-react';
import { getNextStageConfig, StageConfig } from '../game/campaign';
import type { CollectedLootPayload } from '../game/engine';
import { RARITY_META, RunStats, VisualSettings } from '../game/types';
import { ItemLevelBadge } from './ItemLevelBadge';
import { VisualClarityControls } from './VisualClarityControls';

interface EndModalProps {
  variant: 'PAUSED' | 'VICTORY' | 'GAME_OVER';
  stage: StageConfig;
  stats: RunStats;
  bankedLoot: CollectedLootPayload[];
  pendingLootCount: number;
  visualSettings: VisualSettings;
  onToggleProjectileOutlines: () => void;
  onChangePlayerOpacity: (opacity: number) => void;
  onResume?: () => void;
  onNextStage?: () => void;
  onOpenHangar: () => void;
  onRetryStage: () => void;
  onReturnMap: () => void;
  onReturnTitle: () => void;
}

const PILOT_PORTRAIT_URL =
  './src/assets/images/barnaby_pilot_portrait_1795805155837.jpg';

function formatLootItem(item: CollectedLootPayload): {
  kindLabel: string;
  name: string;
  rarity: keyof typeof RARITY_META;
  itemLevel?: number;
} {
  if (item.kind === 'weapon') {
    return {
      kindLabel: 'Weapon',
      name: `${item.weapon.name} (${item.weapon.totalSlots}s)`,
      rarity: item.weapon.rarity,
      itemLevel: item.weapon.itemLevel,
    };
  }
  if (item.kind === 'module') {
    return {
      kindLabel: 'Module',
      name: item.module.name,
      rarity: item.module.rarity,
      itemLevel: item.module.itemLevel,
    };
  }
  if (item.kind === 'cube') {
    return {
      kindLabel: 'Cube',
      name: item.cube.name,
      rarity: item.cube.rarity,
      itemLevel: item.cube.itemLevel,
    };
  }
  return {
    kindLabel: 'Relic',
    name: item.relic.name,
    rarity: 'mythic',
  };
}

export function EndModal({
  variant,
  stage,
  stats,
  bankedLoot,
  pendingLootCount,
  visualSettings,
  onToggleProjectileOutlines,
  onChangePlayerOpacity,
  onResume,
  onNextStage,
  onOpenHangar,
  onRetryStage,
  onReturnMap,
  onReturnTitle,
}: EndModalProps) {
  const nextStage = getNextStageConfig(stage);

  const title =
    variant === 'VICTORY'
      ? stage.isBossStage
        ? `Act ${stage.actNumber} Cleared`
        : `Stage ${stage.code} Cleared`
      : variant === 'PAUSED'
        ? 'Flight Paused'
        : 'Biplane Downed';

  const subtitle =
    variant === 'VICTORY'
      ? stage.isBossStage
        ? `${stage.finaleName} defeated · Act ${stage.actNumber + 1} unlocked!`
        : `${stage.name} secured · Spoils banked to Hangar.`
      : variant === 'PAUSED'
        ? `Stage ${stage.code} · ${stage.name}`
        : `Stage ${stage.code} failed · Unbanked drops lost, saved gear intact.`;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070B14]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-xl bg-[#141923] border border-[#D4A048]/45 p-6 shadow-2xl shadow-black/70">
        <div className="flex items-center gap-4 mb-5">
          <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#D4A048]/60 bg-[#1D2432] shrink-0">
            <img
              src={PILOT_PORTRAIT_URL}
              alt="Barnaby pilot emblem"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-110"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F4EFE6]">
              {title}
            </h2>
            <p className="text-xs text-[#9AA5B8] mt-0.5 leading-snug">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Clean Tabular Run Telemetry */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-4 border-y border-[#262E3E] mb-5">
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Stage</div>
            <div className="text-lg font-mono-tabular font-semibold text-[#F4EFE6]">
              {stage.code} · W{stats.waveReached}/{stage.totalWaves}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Score</div>
            <div className="text-lg font-mono-tabular font-semibold text-[#F5B041]">
              {stats.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Kills</div>
            <div className="text-lg font-mono-tabular font-semibold text-[#F4EFE6]">
              {stats.kills}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">
              {variant === 'VICTORY' ? 'Spoils Banked' : 'Unbanked Spoils'}
            </div>
            <div
              className={`text-lg font-mono-tabular font-semibold ${
                variant === 'VICTORY'
                  ? 'text-emerald-300'
                  : variant === 'GAME_OVER'
                    ? 'text-rose-300'
                    : 'text-amber-300'
              }`}
            >
              {variant === 'VICTORY'
                ? bankedLoot.length
                : variant === 'PAUSED'
                  ? pendingLootCount
                  : stats.lootCollected}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Peak Shots</div>
            <div className="text-lg font-mono-tabular font-semibold text-sky-300">
              {stats.peakBullets}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Overcharges</div>
            <div className="text-lg font-mono-tabular font-semibold text-emerald-300">
              {stats.overchargeEvents}
            </div>
          </div>
        </div>

        {/* Banked Spoils Manifest on Stage Clear */}
        {variant === 'VICTORY' && (
          <div className="mb-5">
            <div className="flex items-center justify-between gap-2 text-xs mb-2">
              <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <PackageCheck className="w-3.5 h-3.5" />
                <span>Banked to Hangar ({bankedLoot.length})</span>
              </span>
              <span className="text-[#9AA5B8]">Open Hangar to equip</span>
            </div>

            {bankedLoot.length === 0 ? (
              <div className="text-xs text-[#64748B] py-2">
                No drops collected during this stage.
              </div>
            ) : (
              <div className="max-h-[144px] overflow-y-auto space-y-1.5 pr-1">
                {bankedLoot.map((item, idx) => {
                  const formatted = formatLootItem(item);
                  const meta = RARITY_META[formatted.rarity];
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0F141F] border border-[#242E42] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`text-[11px] font-semibold shrink-0 ${meta.textClass}`}>
                          {formatted.kindLabel}
                        </span>
                        <span className="text-[#F4EFE6] truncate">
                          {formatted.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {formatted.itemLevel !== undefined && (
                          <ItemLevelBadge level={formatted.itemLevel} size="xs" />
                        )}
                        <span className={`text-[10px] ${meta.textClass}`}>
                          {meta.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Pause Warning for Retreat */}
        {variant === 'PAUSED' && pendingLootCount > 0 && (
          <div className="mb-4 text-xs text-amber-300/90">
            Retreating to the Campaign Map discards {pendingLootCount} unbanked stage{' '}
            {pendingLootCount === 1 ? 'drop' : 'drops'}.
          </div>
        )}

        {/* Combat Visual Clarity Controls during Pause */}
        {variant === 'PAUSED' && (
          <div className="pb-5 mb-5 border-b border-[#262E3E]">
            <VisualClarityControls
              settings={visualSettings}
              onToggleOutlines={onToggleProjectileOutlines}
              onChangeOpacity={onChangePlayerOpacity}
            />
          </div>
        )}

        {/* Clear Single-Line Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {variant === 'PAUSED' && onResume && (
            <button
              type="button"
              onClick={onResume}
              className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Resume
            </button>
          )}

          {variant === 'VICTORY' && onNextStage && (
            <button
              type="button"
              onClick={onNextStage}
              className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Next: {nextStage.code}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {variant === 'GAME_OVER' && (
            <button
              type="button"
              onClick={onRetryStage}
              className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry {stage.code}</span>
            </button>
          )}

          {(variant === 'VICTORY' || variant === 'GAME_OVER') && (
            <button
              type="button"
              onClick={onOpenHangar}
              className="min-h-[42px] px-4 py-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273144] border border-[#D4A048]/45 text-sm font-medium text-[#F4EFE6] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5 text-[#D4A048]" />
              <span>Hangar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReturnMap}
            className="min-h-[42px] px-4 py-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273144] border border-[#333A48] text-sm font-medium text-[#CBD5E1] hover:text-[#F4EFE6] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Map className="w-3.5 h-3.5" />
            <span>{variant === 'PAUSED' ? 'Retreat to Map' : 'Campaign Map'}</span>
          </button>

          {variant === 'PAUSED' && (
            <button
              type="button"
              onClick={onReturnTitle}
              className="min-h-[42px] px-3.5 py-2.5 rounded-lg text-sm font-medium text-[#9AA5B8] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Title
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
