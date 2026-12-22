import { useState } from 'react';
import {
  computeArmorMitigation,
  computeEvadeChance,
  getScaledEnemyAttack,
} from '../../game/defenseCompiler';
import { CompiledDefenseProfile } from '../../game/types';
import { DefenseHoveredLine, PowerCubeIcon } from './CubeGlyph';

interface DefenseStatsStripProps {
  profile: CompiledDefenseProfile;
  areaLevel?: number;
  inspectedLine: DefenseHoveredLine | null;
  showExtraDetails?: boolean;
}

export function DefenseStatsStrip({
  profile,
  areaLevel = 1,
  inspectedLine,
  showExtraDetails = false,
}: DefenseStatsStripProps) {
  const [hoveredStatTip, setHoveredStatTip] = useState<'armor' | 'evasion' | null>(
    null
  );

  const safeAreaLevel = Math.max(1, Math.floor(areaLevel));
  const lightAtk = getScaledEnemyAttack('tabby_pellet', safeAreaLevel);
  const heavyAtk = getScaledEnemyAttack('boss_heavy', safeAreaLevel);

  const lightMitPct = Math.round(
    computeArmorMitigation(profile.armor, lightAtk.damage, profile.armorCap) * 100
  );
  const heavyMitPct = Math.round(
    computeArmorMitigation(profile.armor, heavyAtk.damage, profile.armorCap) * 100
  );
  const waveEvadePct = Math.round(
    computeEvadeChance(profile.evasion, lightAtk.accuracy, profile.evasionCap) * 100
  );

  return (
    <div className="px-4 sm:px-5 py-3 space-y-2.5">
      {/* Sleek 4-Pillar Instrument Strip (no nested inner boxes — clean brass dividers) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-0 md:divide-x md:divide-[#D4A048]/20 text-xs">
        {/* Hull */}
        <div className="md:pr-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <PowerCubeIcon type="hull" size={24} />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-rose-300 leading-none">
                Hull
              </div>
              <div className="text-[11px] text-[#B6A993] mt-0.5 truncate">
                {profile.hullRegenPerSec > 0
                  ? `+${profile.hullRegenPerSec.toFixed(1)}/s repair`
                  : 'Airframe'}
              </div>
            </div>
          </div>
          <span className="font-mono-tabular text-sm sm:text-base font-bold text-[#FAF2E2]">
            {profile.maxHull}
          </span>
        </div>

        {/* Shield */}
        <div className="md:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <PowerCubeIcon type="shield" size={24} />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-sky-300 leading-none">
                Shield
              </div>
              <div className="text-[11px] text-[#B6A993] mt-0.5 truncate">
                {profile.maxShield > 0
                  ? showExtraDetails
                    ? `${profile.esRechargeRate}/s · ${profile.esRechargeDelay}s`
                    : 'Recharging barrier'
                  : 'No barrier'}
              </div>
            </div>
          </div>
          <span className="font-mono-tabular text-sm sm:text-base font-bold text-[#FAF2E2]">
            {profile.maxShield}
          </span>
        </div>

        {/* Armor */}
        <div
          tabIndex={showExtraDetails ? 0 : undefined}
          onMouseEnter={() => {
            if (showExtraDetails) setHoveredStatTip('armor');
          }}
          onMouseLeave={() =>
            setHoveredStatTip((prev) => (prev === 'armor' ? null : prev))
          }
          onFocus={() => {
            if (showExtraDetails) setHoveredStatTip('armor');
          }}
          onBlur={() =>
            setHoveredStatTip((prev) => (prev === 'armor' ? null : prev))
          }
          className="relative md:px-4 flex items-center justify-between gap-2 focus:outline-none"
        >
          {showExtraDetails && hoveredStatTip === 'armor' && (
            <div
              role="tooltip"
              className="pointer-events-none absolute left-0 right-0 bottom-full mb-2 z-20 rounded-lg bg-[#0D0B09] border border-amber-400/70 px-2.5 py-1.5 shadow-xl text-xs text-amber-200"
            >
              Cap <span className="font-mono-tabular">{Math.round(profile.armorCap * 100)}%</span> · Lv <span className="font-mono-tabular">{safeAreaLevel} ({lightAtk.damage}/{heavyAtk.damage}</span> dmg)
            </div>
          )}
          <div className="flex items-center gap-2 min-w-0">
            <PowerCubeIcon type="armor" size={24} />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-300 leading-none">
                Armor
              </div>
              <div className="text-[11px] text-[#B6A993] mt-0.5 truncate">
                {showExtraDetails
                  ? `${lightMitPct}% lt · ${heavyMitPct}% hvy`
                  : `~${lightMitPct}% block`}
              </div>
            </div>
          </div>
          <span className="font-mono-tabular text-sm sm:text-base font-bold text-[#FAF2E2]">
            {profile.armor}
          </span>
        </div>

        {/* Evasion */}
        <div
          tabIndex={showExtraDetails ? 0 : undefined}
          onMouseEnter={() => {
            if (showExtraDetails) setHoveredStatTip('evasion');
          }}
          onMouseLeave={() =>
            setHoveredStatTip((prev) => (prev === 'evasion' ? null : prev))
          }
          onFocus={() => {
            if (showExtraDetails) setHoveredStatTip('evasion');
          }}
          onBlur={() =>
            setHoveredStatTip((prev) => (prev === 'evasion' ? null : prev))
          }
          className="relative md:pl-4 flex items-center justify-between gap-2 focus:outline-none"
        >
          {showExtraDetails && hoveredStatTip === 'evasion' && (
            <div
              role="tooltip"
              className="pointer-events-none absolute left-0 right-0 bottom-full mb-2 z-20 rounded-lg bg-[#0D0B09] border border-emerald-400/70 px-2.5 py-1.5 shadow-xl text-xs text-emerald-200"
            >
              Cap <span className="font-mono-tabular">{Math.round(profile.evasionCap * 100)}%</span> · vs Lv <span className="font-mono-tabular">{safeAreaLevel} ({lightAtk.accuracy}</span> acc)
            </div>
          )}
          <div className="flex items-center gap-2 min-w-0">
            <PowerCubeIcon type="evasion" size={24} />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-emerald-300 leading-none">
                Evasion
              </div>
              <div className="text-[11px] text-[#B6A993] mt-0.5 truncate">
                {showExtraDetails
                  ? `~${waveEvadePct}% evade (Lv ${safeAreaLevel})`
                  : `~${waveEvadePct}% dodge`}
              </div>
            </div>
          </div>
          <span className="font-mono-tabular text-sm sm:text-base font-bold text-[#FAF2E2]">
            {profile.evasion}
          </span>
        </div>
      </div>

      {/* Integrated Fixed-Height Inspector Readout */}
      <div className="pt-2 border-t border-[#D4A048]/18 h-[56px] sm:h-[48px] overflow-y-auto hangar-scroll flex flex-col">
        {inspectedLine ? (
          <div className="my-auto text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
            <span className="font-semibold text-[#FAF2E2]">
              {inspectedLine.title}
            </span>
            <span aria-hidden="true" className="text-[#6B573A]">·</span>
            <span
              className={
                inspectedLine.accent === 'gold'
                  ? 'text-[#F5C563]'
                  : inspectedLine.accent === 'emerald'
                    ? 'text-emerald-300'
                    : 'text-[#D6CBB8]'
              }
            >
              {inspectedLine.detail}
            </span>
          </div>
        ) : (
          <div className="my-auto text-xs text-[#A89B86]">
            Hover or tap any core bay or supply crate below to inspect synergy rules and stats.
          </div>
        )}
      </div>
    </div>
  );
}
