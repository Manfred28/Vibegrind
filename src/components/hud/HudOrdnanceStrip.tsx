import { Fragment } from 'react';
import { Lock } from 'lucide-react';
import {
  CastPlan,
  HudSnapshot,
  ModuleItem,
  RARITY_META,
  WeaponItem,
} from '../../game/types';
import { ModuleIcon } from '../hangar/ModuleIcon';
import { WeaponIcon } from '../hangar/WeaponIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemRarityBadge } from '../ItemRarityBadge';

export interface HudOrdnanceStripProps {
  hud: HudSnapshot;
  weapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  castPlan: CastPlan;
  autoAimEnabled: boolean;
  showExtraDetails?: boolean;
}

export function HudOrdnanceStrip({
  hud,
  weapon,
  openSlots,
  castPlan,
  autoAimEnabled,
  showExtraDetails = false,
}: HudOrdnanceStripProps) {
  const weaponMeta = RARITY_META[weapon.rarity];
  // Forked Frames store lane sockets round-robin (lane 1, lane 2, lane 1, …). Show each lane as one
  // run instead, stem first. The sort is stable, so plain rows keep their order.
  const laneRank = (idx: number): number => {
    const lane = castPlan.slotLane?.[idx];
    return typeof lane === 'number' ? lane + 1 : 0;
  };
  const slotOrder = Array.from({ length: weapon.totalSlots }, (_, idx) => idx).sort(
    (a, b) => laneRank(a) - laneRank(b)
  );

  return (
    <div className="min-w-0">
      {/* Desktop/Tablet Compact Weapon Chain Strip */}
      <div className="hidden md:block bg-[#0B101B]/66 backdrop-blur-[2px] border border-[#D4A048]/25 rounded-md px-2.5 py-1.5 max-w-[490px]">
        <div className="flex items-center justify-between gap-2.5 mb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <WeaponIcon archetypeId={weapon.archetypeId} size={18} />
            <span className={`text-[11px] font-semibold truncate ${weaponMeta.textClass}`}>
              {weapon.name}
            </span>
            <ItemLevelBadge level={weapon.itemLevel} size="xs" />
            <ItemRarityBadge
              rarity={weapon.rarity}
              size="2xs"
              variant="short"
            />
            {showExtraDetails && (
              <>
                <span aria-hidden="true" className="text-[#64748B] text-[10px]">·</span>
                <span className="text-[10px] font-mono-tabular text-[#9AA5B8] shrink-0">
                  {(1 / castPlan.fireInterval).toFixed(1)}/s
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular text-[#9AA5B8] shrink-0">
            {hud.webSlowed && (
              <span className="text-purple-300 font-semibold">WEBBED</span>
            )}
            {autoAimEnabled && (
              <span className="text-[#F5B041] font-semibold">AUTO</span>
            )}
            {showExtraDetails && (
              <span>
                {hud.activePlayerBullets}{' '}
                {hud.activePlayerBullets === 1 ? 'shot' : 'shots'}
              </span>
            )}
            {showExtraDetails && hud.overchargeEvents > 0 && (
              <span className="text-emerald-300">OC×{hud.overchargeEvents}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {slotOrder.map((idx, pos) => {
            const locked = weapon.lockedSlots[idx];
            const mod = locked ?? openSlots[idx] ?? null;
            const depth = castPlan.slotDepths[idx] ?? 0;
            const lane = castPlan.slotLane?.[idx];
            const startsLane =
              typeof lane === 'number' && castPlan.slotLane?.[slotOrder[pos - 1]] !== lane;
            const laneSuffix = typeof lane === 'number' ? ` · Lane ${lane + 1}` : '';
            const isActiveBlock =
              castPlan.slotBlockIndex[idx] === hud.activeBlockIndex && mod !== null;

            const modRarityMeta = mod ? RARITY_META[mod.rarity] : null;

            return (
              <Fragment key={idx}>
                {startsLane && (
                  <span
                    aria-hidden="true"
                    className="flex flex-col items-center shrink-0 text-[8px] font-mono-tabular font-semibold leading-none text-cyan-300"
                  >
                    {lane + 1}
                    <span className="mt-0.5 h-6 w-px bg-cyan-400/60" />
                  </span>
                )}
                <div
                  title={
                    mod && modRarityMeta
                      ? `${mod.name} · ${modRarityMeta.label} (iLvl ${mod.itemLevel})${laneSuffix}`
                      : `Empty slot #${idx + 1}${laneSuffix}`
                  }
                  className={`relative flex flex-col items-center justify-center w-10 h-10 rounded border text-[9px] font-mono-tabular transition-colors overflow-hidden ${
                    mod
                      ? isActiveBlock
                        ? 'bg-[#D4A048]/25 border-[#F5B041] text-[#FFFBEB]'
                        : depth > 0
                          ? 'bg-sky-950/55 border-sky-400/50 text-sky-200'
                          : 'bg-[#1A2130]/85 border-[#475569]/80 text-[#E2E8F0]'
                      : 'bg-[#0F141F]/65 border-[#283142]/80 text-[#475569]'
                  }`}
                >
                  {mod ? (
                    <>
                      <ModuleIcon module={mod} size={18} framed={false} />
                      <div className="flex items-center gap-0.5 leading-none mt-0.5">
                        <span className="font-semibold text-[8px]">
                          {mod.shortCode}
                        </span>
                        {depth > 0 && (
                          <span className="text-[7px] text-sky-300">T{depth}</span>
                        )}
                      </div>
                      {modRarityMeta && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px]"
                          style={{ backgroundColor: modRarityMeta.hex }}
                        />
                      )}
                    </>
                  ) : (
                    <span className="font-semibold">—</span>
                  )}
                  {locked && (
                    <Lock className="w-2 h-2 text-[#D4A048] absolute top-0.5 right-0.5" />
                  )}
                </div>
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* Mobile Compact Weapon & Drops Strip */}
      <div className="md:hidden inline-flex flex-col gap-0.5 max-w-full bg-[#0B101B]/84 backdrop-blur-[2px] border border-[#D4A048]/30 rounded-lg px-2.5 py-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="shrink-0">
            <WeaponIcon archetypeId={weapon.archetypeId} size={16} />
          </div>
          <span className={`text-[11px] font-semibold truncate ${weaponMeta.textClass}`}>
            {weapon.name}
          </span>
          <ItemLevelBadge level={weapon.itemLevel} size="xs" />
          <ItemRarityBadge
            rarity={weapon.rarity}
            size="2xs"
            variant="short"
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-mono-tabular text-[#CBD5E1] leading-none">
          <span>
            Drops <strong className="text-[#F4EFE6]">{hud.lootCollectedCount}</strong>
          </span>
          {hud.dropsOnField > 0 && (
            <>
              <span aria-hidden="true" className="text-[#64748B]">·</span>
              <span className="text-amber-300 font-semibold">
                {hud.dropsOnField} in sky
              </span>
            </>
          )}
          {hud.webSlowed && (
            <>
              <span aria-hidden="true" className="text-[#64748B]">·</span>
              <span className="text-purple-300 font-semibold">WEBBED</span>
            </>
          )}
          {autoAimEnabled && (
            <>
              <span aria-hidden="true" className="text-[#64748B]">·</span>
              <span className="text-[#F5B041] font-semibold">AUTO</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
