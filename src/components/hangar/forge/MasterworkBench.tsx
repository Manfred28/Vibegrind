import { AlertTriangle, Stamp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CRAFT_ORB_META, type ForgeCraftContext } from '../../../game/craftOrbs';
import { getCubeBonusAffixes } from '../../../game/defenseCatalog';
import {
  getMasterworkableModuleStats,
  MASTERWORK_AFFIX_MULT,
  getMasterworkScripCost,
  projectCubeMasterwork,
  projectModuleMasterwork,
  validateCubeMasterwork,
  validateModuleMasterwork,
  validateWeaponMasterwork,
  WEAPON_MASTERWORK_OPTIONS,
} from '../../../game/masterwork';
import type {
  CraftOrbInventory,
  CubeBonusStatKey,
  ModuleBonusStatKey,
  ModuleItem,
  PowerCubeItem,
  WeaponItem,
  WeaponMasterworkStat,
} from '../../../game/types';
import { BrassScripIcon } from '../../BrassScripIcon';
import { CraftOrbIcon } from '../../CraftOrbIcon';
import { PowerCubeIcon } from '../../defense/CubeGlyph';
import { Term } from '../../Term';
import { ModuleIcon } from '../ModuleIcon';
import { WeaponIcon } from '../WeaponIcon';
import { AffixChipRow, DonorList, MasterworkSeal, type DonorEntry } from './ForgeToolPanels';

type Category = 'weapon' | 'module' | 'cube';

interface MasterworkBenchProps {
  readOnly: boolean;
  context: ForgeCraftContext;
  craftOrbs: CraftOrbInventory;
  brassScrip: number;
  weapons: WeaponItem[];
  modules: ModuleItem[];
  cubes: PowerCubeItem[];
  onApplyMasterwork?: (params: { category: Category; targetId: string; stat: string }) => {
    ok: boolean;
    message: string;
  };
  onForgeSuccess?: () => void;
}

const isSealCandidate = (item: { rarity: string; mythicAspectId?: string }) =>
  item.rarity === 'warden' && !item.mythicAspectId;

/** The Winghound Seal bench (§6.5): one Masterwork per Sky Warden piece, deterministic. */
export function MasterworkBench({
  readOnly,
  context,
  craftOrbs,
  brassScrip,
  weapons,
  modules,
  cubes,
  onApplyMasterwork,
  onForgeSuccess,
}: MasterworkBenchProps) {
  const [category, setCategory] = useState<Category>('module');
  const [targetId, setTargetId] = useState<string | null>(null);
  const [stat, setStat] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const wallet = { craftOrbs, brassScrip };

  const entries: DonorEntry[] = useMemo(() => {
    if (category === 'weapon') {
      return weapons.filter(isSealCandidate).map((w) => ({
        id: w.id,
        name: w.name,
        rarity: w.rarity,
        itemLevel: w.itemLevel,
        sub: w.masterwork ? `Sealed · ${w.masterworkStat}` : `${w.totalSlots} slots`,
        icon: <WeaponIcon archetypeId={w.archetypeId} size={28} />,
        disabledReason: w.masterwork ? 'Sealed 1/1' : undefined,
      }));
    }
    if (category === 'module') {
      return modules.filter(isSealCandidate).map((m) => ({
        id: m.id,
        name: m.name,
        rarity: m.rarity,
        itemLevel: m.itemLevel,
        sub: m.affixLabel ?? 'No affixes',
        icon: <ModuleIcon module={m} size={28} />,
        disabledReason: m.masterworkAffix
          ? 'Sealed 1/1'
          : getMasterworkableModuleStats(m).length === 0
            ? 'No sealable affix'
            : undefined,
      }));
    }
    return cubes.filter(isSealCandidate).map((c) => ({
      id: c.id,
      name: c.name,
      rarity: c.rarity,
      itemLevel: c.itemLevel,
      sub: c.affixLabel ?? 'No affixes',
      icon: <PowerCubeIcon type={c.cubeType} size={28} />,
      disabledReason: c.masterworkAffix
        ? 'Sealed 1/1'
        : (getCubeBonusAffixes(c) ?? []).length === 0
          ? 'No sealable affix'
          : undefined,
    }));
  }, [category, cubes, modules, weapons]);

  const weapon = category === 'weapon' ? weapons.find((w) => w.id === targetId) ?? null : null;
  const mod = category === 'module' ? modules.find((m) => m.id === targetId) ?? null : null;
  const cube = category === 'cube' ? cubes.find((c) => c.id === targetId) ?? null : null;
  const target = weapon ?? mod ?? cube;

  const validation = weapon
    ? validateWeaponMasterwork(weapon, stat as WeaponMasterworkStat | null, wallet, context)
    : mod
      ? validateModuleMasterwork(mod, stat as ModuleBonusStatKey | null, wallet, context)
      : cube
        ? validateCubeMasterwork(cube, stat as CubeBonusStatKey | null, wallet, context)
        : null;

  const afterLabel = (() => {
    if (!validation?.valid || !stat) return null;
    if (mod) return projectModuleMasterwork(mod, stat as ModuleBonusStatKey).affixLabel ?? '';
    if (cube) return projectCubeMasterwork(cube, stat as CubeBonusStatKey).affixLabel ?? '';
    return WEAPON_MASTERWORK_OPTIONS.find((o) => o.stat === stat)?.detail ?? '';
  })();

  const scripCost = target ? getMasterworkScripCost(target.itemLevel) : 0;

  const reset = (nextCategory?: Category) => {
    if (nextCategory) setCategory(nextCategory);
    setTargetId(null);
    setStat(null);
    setConfirming(false);
  };

  const strike = () => {
    if (!target || !stat || !validation?.valid || !onApplyMasterwork || readOnly) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    const res = onApplyMasterwork({ category, targetId: target.id, stat });
    setFeedback(res);
    setConfirming(false);
    if (res.ok) {
      setStat(null);
      onForgeSuccess?.();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <section className="lg:col-span-5 rounded-xl bg-[#140F0B]/88 border border-[#7E5D33]/45 p-3.5 space-y-3">
        <div>
          <h3 className="font-display text-sm font-bold text-[#F4EFE6] inline-flex items-center gap-1.5">
            <Stamp className="w-4 h-4 text-[#F5C563]" /> Winghound Seal
          </h3>
          <p className="text-xs text-[#9AA5B8] mt-0.5 leading-snug">
            Stamp one <Term id="masterwork">Masterwork</Term> into a finished Sky Warden piece. One seal per item; it
            never changes slot counts.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0A0E17] border border-[#283142]">
          {(['module', 'cube', 'weapon'] as Category[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => reset(c)}
              className={`flex-1 min-h-[36px] px-2 rounded-md text-xs font-semibold cursor-pointer ${
                category === c ? 'bg-[#D4A048] text-[#0B111E]' : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
              }`}
            >
              {c === 'module' ? 'Modules' : c === 'cube' ? 'Power Cubes' : 'Weapons'}
            </button>
          ))}
        </div>
        <DonorList
          title="Sky Warden pieces"
          emptyText="No Sky Warden pieces of this kind yet. Temper one up first."
          entries={entries}
          selectedId={targetId}
          selectedLabel="Under the stamp"
          onSelect={(id) => {
            setTargetId(id);
            setStat(null);
            setConfirming(false);
            setFeedback(null);
          }}
        />
      </section>

      <section className="lg:col-span-7 rounded-xl bg-gradient-to-b from-[#1F1609]/95 to-[#120C07]/95 border border-[#B6853D]/65 p-3.5 sm:p-4 space-y-3">
        {!target ? (
          <div className="py-10 text-center text-sm text-[#DFD2BA]">Pick a Sky Warden piece to set under the stamp.</div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#FAF2E2] truncate">{target.name}</span>
              <span className="text-[11px] font-mono-tabular text-[#C7B79C]">Lv {target.itemLevel}</span>
            </div>
            {weapon ? (
              <AffixChipRow
                title="Choose the base stat to seal"
                chips={WEAPON_MASTERWORK_OPTIONS.map((o) => ({ stat: o.stat, label: `${o.label}: ${o.detail}` }))}
                selected={stat}
                onSelect={(s) => {
                  setStat(s);
                  setConfirming(false);
                }}
              />
            ) : mod ? (
              <AffixChipRow
                title={`Choose the affix to seal (×${MASTERWORK_AFFIX_MULT})`}
                chips={(mod.bonusStats ?? []).map((s) => ({
                  stat: s.stat,
                  label: s.label,
                  disabledReason: s.stat === 'pierceAdd' ? '+1 Pierce is fixed' : undefined,
                }))}
                selected={stat}
                onSelect={(s) => {
                  setStat(s);
                  setConfirming(false);
                }}
              />
            ) : cube ? (
              <AffixChipRow
                title={`Choose the affix to seal (×${MASTERWORK_AFFIX_MULT})`}
                chips={(getCubeBonusAffixes(cube) ?? []).map((a) => ({ stat: a.stat, label: a.label }))}
                selected={stat}
                onSelect={(s) => {
                  setStat(s);
                  setConfirming(false);
                }}
              />
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-lg bg-[#110D0A]/84 border border-[#7E5D33]/45 p-2.5">
                <div className="text-[11px] font-semibold text-[#9AA5B8]">Before</div>
                <div className="text-[11px] text-amber-200/90 leading-snug mt-1">
                  {weapon
                    ? `Dmg ×${weapon.baseStats.damageMult} · Cadence ×${weapon.baseStats.cadenceMult} · Overcharge +${weapon.baseStats.overchargeBonus}`
                    : (mod ?? cube)?.affixLabel ?? 'No affixes'}
                </div>
              </div>
              <div className={`rounded-lg border p-2.5 ${validation?.valid ? 'bg-[#18120B]/88 border-[#D4A048]/65' : 'bg-[#110D0A]/82 border-[#4A3822]/45'}`}>
                <div className="text-[11px] font-semibold text-[#FDE047] inline-flex items-center gap-1">
                  After <MasterworkSeal />
                </div>
                <div className={`text-[11px] leading-snug mt-1 ${validation?.valid ? 'text-amber-100' : 'text-rose-300'}`}>
                  {validation?.valid ? afterLabel : validation?.reason}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#DFD2BA]">
              <span className="font-semibold text-[#F6D58B]">Cost:</span>
              <span className="inline-flex items-center gap-1">
                <CraftOrbIcon orbId="infusion_core" className="w-4 h-4" /> 1 {CRAFT_ORB_META.infusion_core.name} (have {craftOrbs.infusion_core ?? 0})
              </span>
              <span className="inline-flex items-center gap-1">
                <CraftOrbIcon orbId="add_socket" className="w-4 h-4" /> 1 {CRAFT_ORB_META.add_socket.name} (have {craftOrbs.add_socket ?? 0})
              </span>
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <BrassScripIcon size={12} /> {scripCost.toLocaleString()}
              </span>
            </div>

            {confirming ? (
              <div className="rounded-lg bg-rose-950/50 border border-rose-400/70 p-3 space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-rose-100 leading-snug">
                  <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <span>The Seal is permanent and only one fits each piece. Spend it on {target.name}?</span>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={strike} className="wh-btn-crimson flex-1 min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold cursor-pointer">
                    Confirm Winghound Seal
                  </button>
                  <button type="button" onClick={() => setConfirming(false)} className="wh-btn-steel min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={!validation?.valid || readOnly}
                onClick={strike}
                className={`w-full min-h-[44px] rounded-lg text-sm font-bold ${
                  validation?.valid && !readOnly ? 'wh-btn-brass cursor-pointer' : 'bg-[#1A1A20]/90 text-[#736D65] border border-[#35302B] cursor-not-allowed'
                }`}
              >
                {readOnly ? 'Forge Locked in Flight' : 'Stamp the Seal'}
              </button>
            )}
          </>
        )}
        {feedback && (
          <div className={`px-3 py-2 rounded-md border text-xs ${feedback.ok ? 'bg-emerald-950/45 border-emerald-400/50 text-emerald-200' : 'bg-rose-950/45 border-rose-500/50 text-rose-200'}`}>
            {feedback.message}
          </div>
        )}
      </section>
    </div>
  );
}
