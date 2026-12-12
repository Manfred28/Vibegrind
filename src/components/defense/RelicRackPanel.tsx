import { Flame, Lock, Sparkles, Unlock, X } from 'lucide-react';
import {
  formatRelicImprintLabel,
  getRelicPotencyMult,
  getRelicRank,
  getRelicSalvageSeals,
  RELIC_BLUEPRINTS,
  RELIC_SLOT_COUNT,
} from '../../game/defenseCatalog';
import { CompiledDefenseProfile, DefensiveRelicItem } from '../../game/types';
import { ItemRarityBadge } from '../ItemRarityBadge';
import { SolarSealIcon } from '../SolarSealIcon';
import { DefenseHoveredLine } from './CubeGlyph';
import { RelicIcon } from './RelicIcon';

interface RelicRackPanelProps {
  readOnly: boolean;
  equippedRelics: Array<DefensiveRelicItem | null>;
  relicCargo: DefensiveRelicItem[];
  solarSeals: number;
  profile: CompiledDefenseProfile;
  onAssignRelicSlot: (slotIndex: number, relicId: string) => void;
  onUnequipRelicSlot: (slotIndex: number) => void;
  onToggleRelicLock?: (relicId: string) => void;
  onSalvageRelicForSeals?: (relicId: string) => void;
  onOpenForgeForRelic?: (relicId: string) => void;
  onHoverLine: (line: DefenseHoveredLine | null) => void;
}

export function RelicRackPanel({
  readOnly,
  equippedRelics,
  relicCargo,
  solarSeals,
  profile,
  onAssignRelicSlot,
  onUnequipRelicSlot,
  onToggleRelicLock,
  onSalvageRelicForSeals,
  onOpenForgeForRelic,
  onHoverLine,
}: RelicRackPanelProps) {
  const activeRelic = equippedRelics[0] ?? null;
  const activeRank = activeRelic ? getRelicRank(activeRelic) : 1;
  const activeBlueprint = activeRelic ? RELIC_BLUEPRINTS[activeRelic.relicId] : null;
  const activePotencyPct = Math.round((getRelicPotencyMult(activeRank) - 1) * 100);
  const isSolarApex = activeRank >= 5;

  return (
    <section className="rounded-xl border border-[#8E6A34]/55 bg-gradient-to-b from-[#17120C]/92 to-[#100C08]/95 p-3.5 sm:p-4 space-y-3 shadow-[0_8px_22px_rgba(0,0,0,0.45)]">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#F6D57A] shrink-0" />
          <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#FAF2E2] tracking-wide">
            Keystone Relic Socket
          </h3>
          <span className="text-xs font-mono-tabular text-[#C7B596]">
            {profile.equippedRelics.length}/{RELIC_SLOT_COUNT} Active
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono-tabular">
          <span
            className="inline-flex items-center gap-1.5 text-[#FCE8B2] font-semibold"
            title="Solar Seals — earned in The Eternal Light and from salvaging spare Keystone Relics"
          >
            <SolarSealIcon size={15} />
            <span>{solarSeals.toLocaleString()}</span>
            <span className="text-[#A8967B] font-normal">Seals</span>
          </span>
          {activeRelic && !readOnly && onOpenForgeForRelic && (
            <button
              type="button"
              onClick={() => onOpenForgeForRelic(activeRelic.id)}
              className="wh-btn-brass min-h-[32px] px-2.5 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Awaken in Forge</span>
            </button>
          )}
        </div>
      </div>

      {/* Active 1-Slot Keystone Pedestal */}
      {activeRelic && activeBlueprint ? (
        <div
          onMouseEnter={() =>
            onHoverLine({
              title: `${activeRelic.name} · Rank ${activeRank}/5 (${activeRelic.routeTag})`,
              detail: `${activeRelic.summary}${
                activeRank >= 3
                  ? ` · ${activeBlueprint.twistTitle}: ${activeBlueprint.twistSummary}`
                  : ''
              }`,
              accent: 'gold',
            })
          }
          onMouseLeave={() => onHoverLine(null)}
          className="rounded-lg border border-[#F6D57A]/60 bg-gradient-to-r from-[#231A0F]/95 via-[#18130D]/95 to-[#121622]/90 p-3 sm:p-3.5 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <RelicIcon relicId={activeRelic.relicId} size={42} className="mt-0.5" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-display text-sm font-bold text-[#FFF6DC]">
                    {activeRelic.name}
                  </span>
                  <ItemRarityBadge rarity={activeRelic.rarity} size="xs" />
                  <span className="text-xs font-mono-tabular font-bold text-[#F6D57A]">
                    Rank {activeRank}/5
                  </span>
                  {activePotencyPct > 0 && (
                    <span className="text-[11px] font-mono-tabular text-emerald-300">
                      +{activePotencyPct}% Potency
                    </span>
                  )}
                  <span className="text-[11px] text-[#9AA5B8]">
                    · {activeRelic.routeTag}
                    {isSolarApex ? ' · Solar Apex 1.25×' : ''}
                  </span>
                </div>
                <p className="text-xs text-[#E5DEC9] leading-snug mt-1">
                  {activeRelic.summary}
                </p>
              </div>
            </div>

            {!readOnly && (
              <div className="flex items-center gap-1.5 shrink-0">
                {onToggleRelicLock && (
                  <button
                    type="button"
                    aria-pressed={Boolean(activeRelic.locked)}
                    aria-label={
                      activeRelic.locked
                        ? `Unlock ${activeRelic.name}`
                        : `Lock ${activeRelic.name}`
                    }
                    title={
                      activeRelic.locked
                        ? 'Locked against salvage'
                        : 'Lock against salvage'
                    }
                    onClick={() => onToggleRelicLock(activeRelic.id)}
                    className={`min-h-[32px] min-w-[32px] rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer ${
                      activeRelic.locked
                        ? 'bg-[#33230F] border-[#F5B041] text-[#FDE047]'
                        : 'bg-[#140F0B] border-[#594429] text-[#A8967B] hover:border-[#D4A048] hover:text-[#F5C563]'
                    }`}
                  >
                    {activeRelic.locked ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Unequip Keystone Relic"
                  title="Unequip Keystone Relic"
                  onClick={() => onUnequipRelicSlot(0)}
                  className="min-h-[32px] min-w-[32px] rounded-md border border-[#594429] bg-[#140F0B] text-[#A8967B] hover:border-rose-400/70 hover:text-rose-300 inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Rank 3 Secondary Twist + Celestial Imprints */}
          <div className="pt-2 border-t border-[#D4A048]/25 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 font-mono-tabular">
                <span
                  className={
                    activeRank >= 3
                      ? 'text-[#F6D57A] font-semibold'
                      : 'text-[#7A8499]'
                  }
                >
                  Rank 3 Twist · {activeBlueprint.twistTitle}
                </span>
                <span className="text-[10px] text-[#8E9BB0]">
                  {activeRank >= 3 ? 'Active' : 'Locked'}
                </span>
              </div>
              <div
                className={
                  activeRank >= 3
                    ? 'text-[#E7DFCD] leading-snug'
                    : 'text-[#6F7B90] leading-snug'
                }
              >
                {activeBlueprint.twistSummary}
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="font-mono-tabular text-[#C7B596]">
                Celestial Imprints ({activeRelic.imprints?.length ?? 0}/{activeRank >= 4 ? 2 : 1})
                {activeRank < 4 && (
                  <span className="text-[#7A8499] ml-1.5">· 2nd slot at R4</span>
                )}
              </div>
              {(activeRelic.imprints ?? []).length > 0 ? (
                <div className="space-y-0.5 text-emerald-300 font-mono-tabular">
                  {(activeRelic.imprints ?? []).map((imp) => (
                    <div key={imp.id} className="truncate">
                      · {formatRelicImprintLabel(imp, isSolarApex)}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[#7A8499]">No Imprints etched.</div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-[#6B522F]/70 bg-[#120E09]/70 px-4 py-3.5 text-xs text-[#A8987F] flex flex-wrap items-center justify-between gap-2">
          <span>
            Empty Keystone Relic Socket — equip 1 build-defining Relic from your Vault below.
          </span>
          <span className="font-mono-tabular text-[11px] text-[#C7B596]">
            Dropped in The Eternal Light &amp; Maw M-10+ Charybdis
          </span>
        </div>
      )}

      {/* Keystone Relic Vault */}
      {relicCargo.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#D9C7A7]">
              Keystone Relic Vault ({relicCargo.length})
            </span>
            <span className="text-[11px] text-[#9AA5B8]">
              Click a Relic to swap into your active socket
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {relicCargo.map((relic) => {
              const rank = getRelicRank(relic);
              const bp = RELIC_BLUEPRINTS[relic.relicId];
              const salvageSeals = getRelicSalvageSeals(relic);
              const apex = rank >= 5;

              return (
                <div
                  key={relic.id}
                  onClick={() => {
                    if (!readOnly) onAssignRelicSlot(0, relic.id);
                  }}
                  onMouseEnter={() =>
                    onHoverLine({
                      title: `${relic.name} · Rank ${rank}/5 (${relic.routeTag})`,
                      detail: `${relic.summary}${
                        bp ? ` · R3 ${bp.twistTitle}: ${bp.twistSummary}` : ''
                      }`,
                      accent: 'emerald',
                    })
                  }
                  onMouseLeave={() => onHoverLine(null)}
                  className={`rounded-lg border border-[#6E532E]/60 bg-[#15110C]/90 hover:border-[#F6D57A]/80 p-2.5 space-y-1.5 transition-colors ${
                    readOnly ? 'opacity-90' : 'cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <RelicIcon relicId={relic.relicId} size={30} className="mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#FAF2E2] truncate">
                          {relic.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono-tabular text-[#C7B596]">
                          <ItemRarityBadge
                            rarity={relic.rarity}
                            size="2xs"
                            variant="short"
                          />
                          <span>
                            Rank {rank}/5 · {relic.routeTag}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-1 shrink-0">
                        {onToggleRelicLock && (
                          <button
                            type="button"
                            aria-pressed={Boolean(relic.locked)}
                            aria-label={
                              relic.locked
                                ? `Unlock ${relic.name}`
                                : `Lock ${relic.name}`
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleRelicLock(relic.id);
                            }}
                            className={`min-h-[28px] min-w-[28px] rounded border inline-flex items-center justify-center cursor-pointer ${
                              relic.locked
                                ? 'bg-[#33230F] border-[#F5B041] text-[#FDE047]'
                                : 'bg-[#140F0B] border-[#594429] text-[#A8967B] hover:border-[#D4A048]'
                            }`}
                          >
                            {relic.locked ? (
                              <Lock className="w-3 h-3" />
                            ) : (
                              <Unlock className="w-3 h-3" />
                            )}
                          </button>
                        )}
                        {onSalvageRelicForSeals && !relic.locked && (
                          <button
                            type="button"
                            aria-label={`Salvage ${relic.name} for ${salvageSeals} Solar Seals`}
                            title={`Salvage for +${salvageSeals} Solar Seals`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onHoverLine(null);
                              onSalvageRelicForSeals(relic.id);
                            }}
                            className="min-h-[28px] px-2 rounded border border-[#9E7539]/75 bg-[#23190E] hover:border-[#F6D57A] text-[10.5px] font-mono-tabular font-semibold text-[#FCE8B2] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <SolarSealIcon size={11} />
                            <span>+{salvageSeals}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="text-[10.5px] text-[#BFB39C] line-clamp-2 leading-snug">
                    {relic.summary}
                  </div>

                  {(relic.imprints ?? []).length > 0 && (
                    <div className="text-[10px] font-mono-tabular text-emerald-300/90 truncate">
                      {(relic.imprints ?? [])
                        .map((imp) => formatRelicImprintLabel(imp, apex))
                        .join(' · ')}
                    </div>
                  )}

                  {!readOnly && onOpenForgeForRelic && (
                    <div className="pt-1 flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="text-[#F6D57A]/90 font-semibold">
                        Click card to Equip
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenForgeForRelic(relic.id);
                        }}
                        className="text-[#C7B596] hover:text-[#F6D57A] underline cursor-pointer whitespace-nowrap"
                      >
                        Forge
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
