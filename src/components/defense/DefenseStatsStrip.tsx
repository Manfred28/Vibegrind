import { Activity, Heart, Shield, Wind } from 'lucide-react';
import { useState } from 'react';
import {
  computeArmorMitigation,
  computeEvadeChance,
  getScaledEnemyAttack,
} from '../../game/defenseCompiler';
import { CompiledDefenseProfile } from '../../game/types';
import { DefenseHoveredLine } from './CubeGlyph';

interface DefenseStatsStripProps {
  profile: CompiledDefenseProfile;
  areaLevel?: number;
  inspectedLine: DefenseHoveredLine | null;
}

export function DefenseStatsStrip({
  profile,
  areaLevel = 1,
  inspectedLine,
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
    <section className="pt-4 border-t border-[#222A3A] flex-1 flex flex-col justify-between">
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold text-[#F4EFE6]">Defense</h3>
          <span className="text-[11px] font-mono-tabular text-amber-300/90">
            vs Area Lv {safeAreaLevel}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          {/* Hull */}
          <div className="px-3 py-2.5 rounded-lg bg-[#0E131D] border border-[#222B3B]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-rose-300 font-medium">
                <Heart className="w-3.5 h-3.5" /> Hull
              </span>
              <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                {profile.maxHull}
              </span>
            </div>
            {profile.hullRegenPerSec > 0 && (
              <div className="text-[11px] font-mono-tabular text-[#9AA5B8] mt-1">
                +{profile.hullRegenPerSec.toFixed(1)}/s
              </div>
            )}
          </div>

          {/* Shield */}
          <div className="px-3 py-2.5 rounded-lg bg-[#0E131D] border border-[#222B3B]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sky-300 font-medium">
                <Activity className="w-3.5 h-3.5" /> Shield
              </span>
              <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                {profile.maxShield}
              </span>
            </div>
            {profile.maxShield > 0 && (
              <div className="text-[11px] font-mono-tabular text-[#9AA5B8] mt-1">
                {profile.esRechargeRate}/s · {profile.esRechargeDelay}s
              </div>
            )}
          </div>

          {/* Armor (Area Level scaling & Cap revealed on hover) */}
          <div
            tabIndex={0}
            onMouseEnter={() => setHoveredStatTip('armor')}
            onMouseLeave={() =>
              setHoveredStatTip((prev) => (prev === 'armor' ? null : prev))
            }
            onFocus={() => setHoveredStatTip('armor')}
            onBlur={() =>
              setHoveredStatTip((prev) => (prev === 'armor' ? null : prev))
            }
            className="relative px-3 py-2.5 rounded-lg bg-[#0E131D] border border-[#222B3B] hover:border-amber-500/50 focus:outline-none focus:border-amber-400/70 transition-colors"
          >
            {hoveredStatTip === 'armor' && (
              <div
                role="tooltip"
                className="pointer-events-none absolute left-0 right-0 bottom-full mb-1.5 z-20 rounded-md bg-[#0B111E] border border-amber-500/60 px-2.5 py-1.5 shadow-xl text-[11px] font-mono-tabular text-amber-300"
              >
                Cap {Math.round(profile.armorCap * 100)}% · Area Lv {safeAreaLevel} ({lightAtk.damage}/{heavyAtk.damage} dmg) · Drops at higher Area Lv
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-amber-300 font-medium">
                <Shield className="w-3.5 h-3.5" /> Armor
              </span>
              <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                {profile.armor}
              </span>
            </div>
            <div className="text-[11px] font-mono-tabular text-[#9AA5B8] mt-1">
              {lightMitPct}% light · {heavyMitPct}% heavy
            </div>
            {profile.flatPostArmorDR > 0 && (
              <div className="text-[10px] font-mono-tabular text-amber-300/90 mt-0.5">
                -{profile.flatPostArmorDR} flat dmg
              </div>
            )}
          </div>

          {/* Evasion (Area Level scaling & Cap revealed on hover) */}
          <div
            tabIndex={0}
            onMouseEnter={() => setHoveredStatTip('evasion')}
            onMouseLeave={() =>
              setHoveredStatTip((prev) => (prev === 'evasion' ? null : prev))
            }
            onFocus={() => setHoveredStatTip('evasion')}
            onBlur={() =>
              setHoveredStatTip((prev) => (prev === 'evasion' ? null : prev))
            }
            className="relative px-3 py-2.5 rounded-lg bg-[#0E131D] border border-[#222B3B] hover:border-emerald-500/50 focus:outline-none focus:border-emerald-400/70 transition-colors"
          >
            {hoveredStatTip === 'evasion' && (
              <div
                role="tooltip"
                className="pointer-events-none absolute left-0 right-0 bottom-full mb-1.5 z-20 rounded-md bg-[#0B111E] border border-emerald-500/60 px-2.5 py-1.5 shadow-xl text-[11px] font-mono-tabular text-emerald-300"
              >
                Cap {Math.round(profile.evasionCap * 100)}% · vs Area Lv {safeAreaLevel} ({lightAtk.accuracy} acc) · Drops at higher Area Lv
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-emerald-300 font-medium">
                <Wind className="w-3.5 h-3.5" /> Evasion
              </span>
              <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                {profile.evasion}
              </span>
            </div>
            <div className="text-[11px] font-mono-tabular text-[#9AA5B8] mt-1">
              ~{waveEvadePct}% evade (Lv {safeAreaLevel})
            </div>
            {profile.moveSpeedMult > 1 && (
              <div className="text-[10px] font-mono-tabular text-emerald-300/90 mt-0.5">
                +{Math.round((profile.moveSpeedMult - 1) * 100)}% speed
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Always-rendered fixed-height inspector footer (prevents hover layout shift / flicker) */}
      <div className="mt-3 pt-2.5 border-t border-[#1F2736] min-h-[44px] flex flex-col justify-center">
        {inspectedLine ? (
          <div className="text-[11px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
            <span className="font-semibold text-[#F4EFE6]">{inspectedLine.title}</span>
            <span aria-hidden="true" className="text-[#475569]">·</span>
            <span
              className={`font-mono-tabular ${
                inspectedLine.accent === 'gold'
                  ? 'text-[#F5B041]'
                  : inspectedLine.accent === 'emerald'
                    ? 'text-emerald-300'
                    : 'text-[#CBD5E1]'
              }`}
            >
              {inspectedLine.detail}
            </span>
          </div>
        ) : (
          <div className="text-[11px] text-[#64748B]">
            Hover or tap any cube or relic to inspect synergy rules and stats.
          </div>
        )}
      </div>
    </section>
  );
}
