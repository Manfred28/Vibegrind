import { useMemo, useState } from 'react';
import { Archive, Lock, ScrollText, Sparkles } from 'lucide-react';
import { createModuleItem, MODULE_BLUEPRINTS } from '../../game/catalog';
import { getModuleRole, SCENARIO_DISPLAY_LABELS } from '../../game/moduleRoles';
import {
  getNextSchematicTier,
  getPopulatedSchematicTierDepths,
  getSchematicPrice,
  getSchematicsForTier,
  isSchematicTierUnlocked,
  type SchematicDef,
  type SchematicProgress,
} from '../../game/schematics';
import { ModuleIcon } from './ModuleIcon';
import { KIND_ACCENTS, KIND_LABELS } from './moduleFormatting';

export interface DraftingTableBindings {
  progress: SchematicProgress;
  clearedStageIds: readonly string[];
  brassScrip: number;
  onBuy: (schematicId: string) => { ok: boolean; reason?: string };
  onClaim: (schematicId: string) => { ok: boolean; reason?: string };
  onToggleShelf: (schematicId: string) => void;
}

interface DraftingTableProps extends DraftingTableBindings {
  readOnly?: boolean;
}

const REASON_TEXT: Record<string, string> = {
  scrip: 'Not enough Brass Scrip.',
  locked: 'Clear that depth to open this tier.',
  owned: 'Already on file.',
  no_picks: 'No free picks left.',
  unknown: 'Unknown schematic.',
};

function SchematicRow({
  def,
  progress,
  unlocked,
  brassScrip,
  readOnly,
  onBuy,
  onClaim,
  onToggleShelf,
}: {
  def: SchematicDef;
  progress: SchematicProgress;
  unlocked: boolean;
  brassScrip: number;
  readOnly: boolean;
  onBuy: (id: string) => void;
  onClaim: (id: string) => void;
  onToggleShelf: (id: string) => void;
}) {
  const bp = MODULE_BLUEPRINTS[def.archetypeId];
  const iconItem = useMemo(() => createModuleItem(def.archetypeId, 'ace', false, 41), [def.archetypeId]);
  const role = getModuleRole(def.archetypeId);
  const owned = progress.owned.includes(def.id);
  const shelved = progress.shelved.includes(def.id);
  const price = getSchematicPrice(def);
  const [confirmClaim, setConfirmClaim] = useState(false);

  return (
    <li
      className={`rounded-xl border p-3 flex flex-col gap-2 ${
        owned
          ? 'bg-sky-950/35 border-sky-400/45'
          : unlocked
            ? 'bg-[#16110B]/90 border-[#C9A25A]/55'
            : 'bg-black/35 border-white/10 opacity-75'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <div className={unlocked || owned ? '' : 'grayscale'}>
          <ModuleIcon module={iconItem} size={34} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-display font-bold text-sm text-[#FAF2E2]">{bp?.name ?? def.archetypeId}</span>
            <span className={`text-[10px] font-mono-tabular uppercase ${KIND_ACCENTS[bp?.kind ?? 'projectile']}`}>
              {KIND_LABELS[bp?.kind ?? 'projectile']}
            </span>
          </div>
          <p className="text-[11px] leading-snug text-[#D6C9B4]">{bp?.summary}</p>
          {role && <p className="text-[11px] leading-snug italic text-[#C8B99D] mt-0.5">{role.identity}</p>}
        </div>
      </div>

      {role && (role.strongIn.length > 0 || role.weakIn.length > 0) && (
        <div className="flex flex-wrap gap-1 text-[10px] font-mono-tabular">
          {role.strongIn.map((sc) => (
            <span key={`s-${sc}`} className="px-1.5 py-0.5 rounded border border-emerald-400/45 bg-emerald-500/10 text-emerald-200">
              Strong vs {SCENARIO_DISPLAY_LABELS[sc]}
            </span>
          ))}
          {role.weakIn.map((sc) => (
            <span key={`w-${sc}`} className="px-1.5 py-0.5 rounded border border-rose-400/40 bg-rose-500/10 text-rose-200">
              Weak vs {SCENARIO_DISPLAY_LABELS[sc]}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-auto">
        {owned ? (
          <>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-200">
              <ScrollText className="w-3.5 h-3.5" /> On file
              {shelved ? ' · shelved (not dropping)' : ' · dropping'}
            </span>
            <button
              type="button"
              disabled={readOnly}
              onClick={() => onToggleShelf(def.id)}
              title={
                shelved
                  ? 'Put it back into drops and the Bazaar.'
                  : 'Stop it from dropping. Copies you own are kept.'
              }
              className="ml-auto min-h-[36px] px-2.5 py-1 rounded-md border border-sky-300/40 text-[11px] text-sky-100 hover:bg-sky-500/15 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Archive className="w-3.5 h-3.5" /> {shelved ? 'Unshelve' : 'Shelve'}
            </button>
          </>
        ) : unlocked ? (
          <>
            <button
              type="button"
              disabled={readOnly || brassScrip < price}
              onClick={() => onBuy(def.id)}
              title={brassScrip < price ? REASON_TEXT.scrip : 'Buy the schematic. A copy goes to your cargo.'}
              className="wh-btn-brass min-h-[36px] px-3 py-1 rounded-md text-[11.5px] font-display font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Buy · {price.toLocaleString()} Scrip
            </button>
            {progress.veteranPicks > 0 &&
              (confirmClaim ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-100">
                  Use a free pick?
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => {
                      setConfirmClaim(false);
                      onClaim(def.id);
                    }}
                    className="min-h-[32px] px-2 py-0.5 rounded border border-amber-300/60 bg-amber-500/20 font-semibold cursor-pointer"
                  >
                    Claim
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClaim(false)}
                    className="min-h-[32px] px-2 py-0.5 rounded border border-white/20 cursor-pointer"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => setConfirmClaim(true)}
                  className="min-h-[36px] px-2.5 py-1 rounded-md border border-amber-300/50 text-[11px] text-amber-100 hover:bg-amber-500/15 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Claim (free)
                </button>
              ))}
          </>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] text-[#A8977A]">
            <Lock className="w-3.5 h-3.5" /> Clear D-{def.tierDepth} to open · {price.toLocaleString()} Scrip
          </span>
        )}
      </div>
    </li>
  );
}

/**
 * Hangar Drafting Table (decision record 0012): the Endless Dark Schematic shop.
 * Tiers open as Endless Dark depths are cleared; locked tiers stay visible so pilots know what
 * they are working toward.
 */
export function DraftingTable({
  progress,
  clearedStageIds,
  brassScrip,
  onBuy,
  onClaim,
  onToggleShelf,
  readOnly = false,
}: DraftingTableProps) {
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const tiers = getPopulatedSchematicTierDepths();
  const next = getNextSchematicTier(clearedStageIds);
  const ownedCount = progress.owned.length;
  const total = tiers.reduce((n, d) => n + getSchematicsForTier(d).length, 0);

  const report = (res: { ok: boolean; reason?: string }, okText: string) =>
    setFeedback(res.ok ? { ok: true, text: okText } : { ok: false, text: REASON_TEXT[res.reason ?? 'unknown'] });

  return (
    <section className="space-y-3" aria-label="Drafting Table">
      <div className="rounded-xl border border-sky-400/35 bg-[#0B1622]/90 px-3.5 py-3 text-[12px] leading-snug text-[#D9E7F2]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-display font-bold text-sm text-sky-100 inline-flex items-center gap-1.5">
            <ScrollText className="w-4 h-4" /> Drafting Table
          </span>
          <span className="font-mono-tabular text-[11px] text-sky-200/85">
            {ownedCount}/{total} on file · {brassScrip.toLocaleString()} Scrip
          </span>
          {progress.veteranPicks > 0 && (
            <span className="font-mono-tabular text-[11px] text-amber-200">
              {progress.veteranPicks} free pick{progress.veteranPicks === 1 ? '' : 's'}
            </span>
          )}
        </div>
        <p className="mt-1 text-[11.5px] text-[#B9CBDA]">
          Endless Dark ordnance. A schematic puts its module into your drops and the Bazaar, and
          the first copy comes with it. New tiers open as you clear deeper. Warrants sometimes pay
          schematics too.
        </p>
        {next && (
          <p className="mt-1 text-[11.5px] text-amber-100">
            Next: D-{next.depth} ·{' '}
            {next.schematics.map((s) => MODULE_BLUEPRINTS[s.archetypeId]?.name ?? s.archetypeId).join(', ')}
          </p>
        )}
        {feedback && (
          <p role="status" className={`mt-1 text-[11.5px] ${feedback.ok ? 'text-emerald-200' : 'text-rose-200'}`}>
            {feedback.text}
          </p>
        )}
      </div>

      {tiers.map((depth) => {
        const unlocked = isSchematicTierUnlocked(depth, clearedStageIds);
        return (
          <div key={depth}>
            <h3 className="mb-1.5 text-[11px] font-mono-tabular uppercase tracking-wide text-[#C9A25A] inline-flex items-center gap-1.5">
              {unlocked ? null : <Lock className="w-3 h-3" />}D-{depth} tier
            </h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {getSchematicsForTier(depth).map((def) => (
                <SchematicRow
                  key={def.id}
                  def={def}
                  progress={progress}
                  unlocked={unlocked}
                  brassScrip={brassScrip}
                  readOnly={readOnly}
                  onBuy={(id) =>
                    report(onBuy(id), `${MODULE_BLUEPRINTS[def.archetypeId]?.name} schematic bought. A copy is in your cargo.`)
                  }
                  onClaim={(id) =>
                    report(onClaim(id), `${MODULE_BLUEPRINTS[def.archetypeId]?.name} claimed. A copy is in your cargo.`)
                  }
                  onToggleShelf={onToggleShelf}
                />
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
