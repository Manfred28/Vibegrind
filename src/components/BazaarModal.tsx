import { Check, RefreshCw, Sparkles, Star, Wrench, X } from 'lucide-react';
import { useState } from 'react';
import {
  BARON_BAZAAR_BACKDROP_URL,
  BazaarOffer,
  BazaarSession,
  getCubeSalvageValue,
  getModuleSalvageValue,
  getWeaponSalvageValue,
} from '../game/bazaar';
import { CUBE_TYPE_META } from '../game/defenseCatalog';
import {
  ModuleItem,
  PowerCubeItem,
  RARITY_META,
  Rarity,
  WeaponItem,
} from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { PowerCubeIcon } from './defense/CubeGlyph';
import {
  formatModuleStatLines,
  KIND_ACCENTS,
  KIND_LABELS,
} from './hangar/moduleFormatting';
import { ModuleIcon } from './hangar/ModuleIcon';
import { WeaponIcon } from './hangar/WeaponIcon';
import { BazaarSpeechEvent, pickBazaarSpeechLine } from '../game/radioChatter';
import { ItemLevelBadge } from './ItemLevelBadge';
import { SpeakerPortrait } from './RadioChatterOverlay';

type SalvageScope = 'all' | 'weapon' | 'module' | 'cube';

interface BazaarModalProps {
  session: BazaarSession;
  brassScrip: number;
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  cargo: ModuleItem[];
  cubeCargo: PowerCubeItem[];
  onBuyOffer: (offerId: string) => void;
  onReroll: () => void;
  onScrapWeapon: (weaponId: string) => void;
  onScrapModule: (moduleId: string) => void;
  onScrapCube: (cubeId: string) => void;
  onBulkScrap: (
    scope: SalvageScope,
    rarities: ReadonlyArray<Rarity>
  ) => { count: number; scrip: number };
  onClose: () => void;
  onDepartNextWave: () => void;
}

const STAR_GLINTS: ReadonlyArray<{
  left: string;
  top: string;
  size: number;
  delay: string;
}> = [
  { left: '20%', top: '62%', size: 15, delay: '0s' },
  { left: '34%', top: '76%', size: 12, delay: '0.8s' },
  { left: '49%', top: '54%', size: 17, delay: '1.5s' },
  { left: '66%', top: '70%', size: 14, delay: '2.2s' },
  { left: '79%', top: '56%', size: 13, delay: '2.9s' },
];

const GOLD_MOTES: ReadonlyArray<{
  left: string;
  top: string;
  size: number;
  delay: string;
}> = [
  { left: '26%', top: '72%', size: 4, delay: '0.3s' },
  { left: '45%', top: '68%', size: 5, delay: '1.9s' },
  { left: '61%', top: '78%', size: 4, delay: '3.6s' },
  { left: '74%', top: '66%', size: 3.5, delay: '5.1s' },
];

function getOfferSlotLabel(offer: BazaarOffer): string {
  if (offer.slotKind === 'weapon') return 'Weapon Chassis';
  if (offer.slotKind === 'projectile') return 'Projectile';
  if (offer.slotKind === 'cube') return 'Power Cube';
  if (offer.module) return KIND_LABELS[offer.module.kind];
  return 'Support Module';
}

export function BazaarModal({
  session,
  brassScrip,
  weapons,
  equippedWeapon,
  cargo,
  cubeCargo,
  onBuyOffer,
  onReroll,
  onScrapWeapon,
  onScrapModule,
  onScrapCube,
  onBulkScrap,
  onClose,
  onDepartNextWave,
}: BazaarModalProps) {
  const [activeTab, setActiveTab] = useState<'shelves' | 'salvage'>('shelves');
  const [salvageScope, setSalvageScope] = useState<SalvageScope>('all');
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [baronLine, setBaronLine] = useState<string>(() =>
    pickBazaarSpeechLine('open')
  );

  const sayBaron = (event: BazaarSpeechEvent) => {
    setBaronLine((prev) => pickBazaarSpeechLine(event, prev));
  };

  const handleBuyOffer = (offer: BazaarOffer) => {
    if (brassScrip < offer.price) {
      sayBaron('broke');
      return;
    }
    onBuyOffer(offer.id);
    sayBaron(offer.isSpecialDeal ? 'buy_special' : 'buy');
  };

  const handleReroll = () => {
    if (rerollsLeft <= 0 || unpurchasedCount === 0) return;
    if (brassScrip < session.rerollCost) {
      sayBaron('broke');
      return;
    }
    onReroll();
    sayBaron('restock');
  };

  const handleBulkScrap = (rarities: ReadonlyArray<Rarity>) => {
    const res = onBulkScrap(salvageScope, rarities);
    if (res.count > 0) sayBaron('salvage');
  };

  const salvageableWeapons = weapons.filter((w) => w.id !== equippedWeapon.id);
  const totalSalvageable =
    salvageableWeapons.length + cargo.length + cubeCargo.length;

  const computeBulkPreview = (
    scope: SalvageScope,
    rarities: ReadonlyArray<Rarity>
  ): { count: number; scrip: number } => {
    const rSet = new Set<Rarity>(rarities);
    let count = 0;
    let scrip = 0;
    if (scope === 'all' || scope === 'weapon') {
      for (const w of salvageableWeapons) {
        if (rSet.has(w.rarity)) {
          count += 1;
          scrip += getWeaponSalvageValue(w);
        }
      }
    }
    if (scope === 'all' || scope === 'module') {
      for (const m of cargo) {
        if (rSet.has(m.rarity)) {
          count += 1;
          scrip += getModuleSalvageValue(m);
        }
      }
    }
    if (scope === 'all' || scope === 'cube') {
      for (const c of cubeCargo) {
        if (rSet.has(c.rarity)) {
          count += 1;
          scrip += getCubeSalvageValue(c);
        }
      }
    }
    return { count, scrip };
  };

  const stdBulk = computeBulkPreview(salvageScope, ['standard']);
  const brassBulk = computeBulkPreview(salvageScope, ['brass']);
  const stdBrassBulk = computeBulkPreview(salvageScope, ['standard', 'brass']);

  const visibleWeapons =
    salvageScope === 'all' || salvageScope === 'weapon' ? salvageableWeapons : [];
  const visibleModules =
    salvageScope === 'all' || salvageScope === 'module' ? cargo : [];
  const visibleCubes =
    salvageScope === 'all' || salvageScope === 'cube' ? cubeCargo : [];
  const visibleCount =
    visibleWeapons.length + visibleModules.length + visibleCubes.length;

  const rerollsLeft = Math.max(0, session.maxRerolls - session.rerollsUsed);
  const canReroll = rerollsLeft > 0 && brassScrip >= session.rerollCost;
  const unpurchasedCount = session.offers.filter((o) => !o.purchased).length;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070B14]/84 p-3 sm:p-5 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Gilded Baron Bazaar"
    >
      <div className="w-full max-w-[1060px] max-h-[93vh] flex flex-col rounded-xl bg-[#121620] border border-[#D4A048]/55 shadow-2xl shadow-black/80 overflow-hidden">
        {/* BESPOKE PAINTED HERO BANNER WITH AMBIENT LANTERN GLOW & SPARKLING GOLD GLINTS */}
        <div className="relative shrink-0 overflow-hidden border-b border-[#D4A048]/35 bg-[#19130D]">
          <div className="relative h-[168px] sm:h-[205px] w-full overflow-hidden">
            {!backdropFailed ? (
              <img
                src={BARON_BAZAAR_BACKDROP_URL}
                alt="The Gilded Baron lounging atop a gleaming mountain of gold coins inside his flying cargo bazaar"
                referrerPolicy="no-referrer"
                onError={() => setBackdropFailed(true)}
                className="w-full h-full object-cover object-[50%_40%]"
              />
            ) : (
              <div
                className="w-full h-full"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 72%, rgba(212,160,72,0.34), rgba(20,16,12,0.96) 68%)',
                }}
              />
            )}

            {/* Warm breathing lantern glow overlay */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bazaar-lantern-glow"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 62%, rgba(253, 224, 71, 0.22), rgba(212, 160, 72, 0.08) 46%, transparent 72%)',
              }}
            />

            {/* Twinkling 4-point gold coin glints over the hoard */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              {STAR_GLINTS.map((g, idx) => (
                <svg
                  key={idx}
                  width={g.size}
                  height={g.size}
                  viewBox="0 0 24 24"
                  className="absolute bazaar-gold-twinkle drop-shadow-[0_0_6px_rgba(253,224,71,0.85)]"
                  style={{
                    left: g.left,
                    top: g.top,
                    animationDelay: g.delay,
                  }}
                >
                  <path
                    d="M12 0L14.8 9.2L24 12L14.8 14.8L12 24L9.2 14.8L0 12L9.2 9.2L12 0Z"
                    fill="#FEF08A"
                  />
                </svg>
              ))}
              {GOLD_MOTES.map((m, idx) => (
                <span
                  key={idx}
                  className="absolute rounded-full bg-[#FDE047] bazaar-mote-float shadow-[0_0_6px_rgba(253,224,71,0.8)]"
                  style={{
                    left: m.left,
                    top: m.top,
                    width: m.size,
                    height: m.size,
                    animationDelay: m.delay,
                  }}
                />
              ))}
            </div>

            {/* WCAG-safe ink scrim so header copy & controls stay razor-sharp */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121620] via-[#121620]/45 to-[#0B0E17]/75" />

            {/* Top-Right Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Bazaar"
              className="absolute top-3 right-3 z-10 flex items-center justify-center w-9 h-9 rounded-lg bg-[#0D111B]/82 hover:bg-[#1A2130] border border-[#D4A048]/45 text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Bottom Header Overlay: Title + Live Purse + Restock & Quick Salvage Controls */}
            <div className="absolute inset-x-0 bottom-0 z-10 px-4 sm:px-6 pb-3.5 pt-6 flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#F5B041]">
                  Act {session.actNumber}-{session.stageIndex} · Area Lv{' '}
                  {session.areaLevel} · Smuggled Cargo
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4EFE6] leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                  Gilded Baron Bazaar
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Brass Scrip Purse */}
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B0F19]/92 border border-[#D4A048]/65 shadow-md shadow-black/50">
                  <BrassScripIcon size={18} />
                  <div className="leading-none">
                    <div className="text-[9px] font-mono-tabular uppercase tracking-wide text-[#9AA5B8]">
                      Brass Scrip
                    </div>
                    <div className="text-sm sm:text-base font-mono-tabular font-bold text-[#FDE047]">
                      {brassScrip.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* 1-Time Paid Restock */}
                <button
                  type="button"
                  disabled={rerollsLeft <= 0 || unpurchasedCount === 0}
                  aria-disabled={!canReroll || unpurchasedCount === 0}
                  onClick={handleReroll}
                  title={
                    rerollsLeft <= 0
                      ? 'Shelves already restocked for this visit (1/1)'
                      : brassScrip < session.rerollCost
                        ? `Need ${session.rerollCost - brassScrip} more Brass Scrip to restock`
                        : 'Restock all unpurchased shelf slots (1 per visit)'
                  }
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    canReroll && unpurchasedCount > 0
                      ? 'bg-[#171E2D]/95 hover:bg-[#222C42] border-[#D4A048]/50 hover:border-[#F5B041] text-[#F4EFE6] cursor-pointer'
                      : 'bg-[#171E2D]/70 border-[#D4A048]/25 text-[#9AA5B8] opacity-60 cursor-pointer disabled:cursor-not-allowed'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#F5B041]" />
                  {rerollsLeft > 0 ? (
                    <>
                      <span>Restock</span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[#FDE047]">
                        <BrassScripIcon size={13} />
                        {session.rerollCost}
                      </span>
                    </>
                  ) : (
                    <span className="text-[#9AA5B8]">Restocked 1/1</span>
                  )}
                </button>

                {/* Shelves / Quick Salvage Switch */}
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0F19]/92 border border-[#283142]">
                  <button
                    type="button"
                    onClick={() => setActiveTab('shelves')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === 'shelves'
                        ? 'bg-[#D4A048] text-[#0B111E]'
                        : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                    }`}
                  >
                    Shelves ({unpurchasedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('salvage')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === 'salvage'
                        ? 'bg-[#D4A048] text-[#0B111E]'
                        : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                    }`}
                  >
                    <Wrench className="w-3 h-3" />
                    <span>Quick Salvage ({totalSalvageable})</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Live Gilded Baron Portrait & Reactive Merchant Speech Strip */}
          <div className="px-4 sm:px-6 py-2.5 bg-[#0E131D] border-t border-[#D4A048]/25 flex items-center gap-3">
            <SpeakerPortrait
              speakerId="gilded_baron"
              sizeClass="w-10 h-10 sm:w-11 sm:h-11"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5 text-[11px] leading-none mb-0.5">
                <span className="font-display font-semibold text-[#FDE047]">
                  The Gilded Baron
                </span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span className="text-[#9AA5B8]">Sky-Smuggler Bazaar</span>
              </div>
              <p className="text-xs sm:text-[13px] text-[#F4EFE6] leading-snug">
                &ldquo;{baronLine}&rdquo;
              </p>
            </div>
          </div>
        </div>

        {/* MAIN CONTENT: 6-SLOT SHELF OR QUICK SALVAGE */}
        <div className="flex-1 overflow-y-auto hangar-scroll px-4 sm:px-6 py-4">
          {activeTab === 'shelves' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {session.offers.map((offer) => (
                <BazaarOfferCard
                  key={offer.id}
                  offer={offer}
                  brassScrip={brassScrip}
                  onBuy={() => handleBuyOffer(offer)}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Type-Scoped & Rarity-Based 1-Click Quick Salvage Controls */}
              <div className="rounded-lg bg-[#0E131D] border border-[#252E40] p-3 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0A0E17] border border-[#222B3C]">
                    {(
                      [
                        ['all', `All Spare (${totalSalvageable})`],
                        ['weapon', `Weapons (${salvageableWeapons.length})`],
                        ['module', `Modules (${cargo.length})`],
                        ['cube', `Cubes (${cubeCargo.length})`],
                      ] as Array<[SalvageScope, string]>
                    ).map(([scope, label]) => (
                      <button
                        key={scope}
                        type="button"
                        onClick={() => setSalvageScope(scope)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          salvageScope === scope
                            ? 'bg-[#D4A048] text-[#0B111E] font-semibold'
                            : 'text-[#9AA5B8] hover:text-[#F4EFE6]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-[#9AA5B8]">
                    Equipped gear &amp; Ace-Grade items stay safe from bulk salvage.
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={stdBulk.count === 0}
                    onClick={() => handleBulkScrap(['standard'])}
                    className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#181F2D] hover:bg-[#232D42] disabled:opacity-40 disabled:cursor-not-allowed border border-[#3B4861] hover:border-[#F5B041]/75 text-xs font-semibold text-[#F4EFE6] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Salvage Standard ({stdBulk.count})</span>
                    {stdBulk.scrip > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[#FDE047]">
                        <BrassScripIcon size={12} />+{stdBulk.scrip.toLocaleString()}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={brassBulk.count === 0}
                    onClick={() => handleBulkScrap(['brass'])}
                    className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#1F1A11] hover:bg-[#2E2414] disabled:opacity-40 disabled:cursor-not-allowed border border-[#D4A048]/50 hover:border-[#FDE047] text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Salvage Brass ({brassBulk.count})</span>
                    {brassBulk.scrip > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[#FDE047]">
                        <BrassScripIcon size={12} />+{brassBulk.scrip.toLocaleString()}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={stdBrassBulk.count === 0}
                    onClick={() => handleBulkScrap(['standard', 'brass'])}
                    className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#2A1F0E] hover:bg-[#3A2A12] disabled:opacity-40 disabled:cursor-not-allowed border border-[#F5B041]/60 hover:border-[#FDE047] text-xs font-semibold text-[#FDE047] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Salvage Standard + Brass ({stdBrassBulk.count})</span>
                    {stdBrassBulk.scrip > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono-tabular">
                        <BrassScripIcon size={12} />+{stdBrassBulk.scrip.toLocaleString()}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {visibleCount === 0 ? (
                <div className="py-10 text-center text-sm text-[#64748B] rounded-lg border border-dashed border-[#262F40]">
                  No spare gear matching this filter.
                </div>
              ) : (
                <>
                  {/* Spare Weapons */}
                  {visibleWeapons.length > 0 && (
                    <section>
                      <h3 className="text-xs font-mono-tabular uppercase tracking-wide text-[#F5B041] mb-2">
                        Spare Weapons ({visibleWeapons.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {visibleWeapons.map((wpn) => {
                          const meta = RARITY_META[wpn.rarity];
                          const val = getWeaponSalvageValue(wpn);
                          return (
                            <div
                              key={wpn.id}
                              className={`px-3 py-2.5 rounded-lg bg-[#151B27] border ${meta.borderClass} flex items-center justify-between gap-2`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <WeaponIcon archetypeId={wpn.archetypeId} size={28} />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                      className={`text-xs font-semibold truncate ${
                                        wpn.rarity === 'standard'
                                          ? 'text-[#F4EFE6]'
                                          : meta.textClass
                                      }`}
                                    >
                                      {wpn.name}
                                    </span>
                                    <ItemLevelBadge level={wpn.itemLevel} size="xs" />
                                  </div>
                                  <div className="text-[10px] font-mono-tabular text-[#9AA5B8]">
                                    {wpn.totalSlots}s · {meta.label}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  onScrapWeapon(wpn.id);
                                  sayBaron('salvage');
                                }}
                                className="shrink-0 px-2.5 py-1.5 rounded-md bg-[#241B0E] hover:bg-[#362712] border border-[#D4A048]/55 hover:border-[#FDE047] text-[11px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <BrassScripIcon size={13} />
                                <span>+{val}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Spare Ordnance Modules */}
                  {visibleModules.length > 0 && (
                    <section>
                      <h3 className="text-xs font-mono-tabular uppercase tracking-wide text-sky-300 mb-2">
                        Ordnance Cargo ({visibleModules.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {visibleModules.map((mod) => {
                          const meta = RARITY_META[mod.rarity];
                          const val = getModuleSalvageValue(mod);
                          const formatted = formatModuleStatLines(mod);
                          return (
                            <div
                              key={mod.id}
                              className={`px-3 py-2.5 rounded-lg bg-[#151B27] border ${meta.borderClass} flex items-center justify-between gap-2`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <ModuleIcon module={mod} size={26} />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                      className={`text-xs font-semibold truncate ${
                                        mod.rarity === 'standard'
                                          ? 'text-[#F4EFE6]'
                                          : meta.textClass
                                      }`}
                                    >
                                      {mod.name}
                                    </span>
                                    <ItemLevelBadge level={mod.itemLevel} size="xs" />
                                  </div>
                                  <div className="text-[10px] font-mono-tabular text-[#9AA5B8] truncate">
                                    {formatted.coreLines.slice(0, 2).join(' · ')}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  onScrapModule(mod.id);
                                  sayBaron('salvage');
                                }}
                                className="shrink-0 px-2.5 py-1.5 rounded-md bg-[#241B0E] hover:bg-[#362712] border border-[#D4A048]/55 hover:border-[#FDE047] text-[11px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <BrassScripIcon size={13} />
                                <span>+{val}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Spare Power Cubes */}
                  {visibleCubes.length > 0 && (
                    <section>
                      <h3 className="text-xs font-mono-tabular uppercase tracking-wide text-emerald-300 mb-2">
                        Power Cube Cargo ({visibleCubes.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {visibleCubes.map((cube) => {
                          const rarityMeta = RARITY_META[cube.rarity];
                          const cubeMeta = CUBE_TYPE_META[cube.cubeType];
                          const val = getCubeSalvageValue(cube);
                          return (
                            <div
                              key={cube.id}
                              className={`px-3 py-2.5 rounded-lg bg-[#151B27] border ${rarityMeta.borderClass} flex items-center justify-between gap-2`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <PowerCubeIcon type={cube.cubeType} size={28} />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                      className={`text-xs font-semibold truncate ${
                                        cube.rarity === 'standard'
                                          ? 'text-[#F4EFE6]'
                                          : rarityMeta.textClass
                                      }`}
                                    >
                                      {cube.name}
                                    </span>
                                    <ItemLevelBadge level={cube.itemLevel} size="xs" />
                                  </div>
                                  <div className="text-[10px] font-mono-tabular text-[#9AA5B8]">
                                    <span className={cubeMeta.textClass}>
                                      +{cube.primaryValue} {cubeMeta.label}
                                    </span>
                                    {' · '}
                                    {rarityMeta.label}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  onScrapCube(cube.id);
                                  sayBaron('salvage');
                                }}
                                className="shrink-0 px-2.5 py-1.5 rounded-md bg-[#241B0E] hover:bg-[#362712] border border-[#D4A048]/55 hover:border-[#FDE047] text-[11px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <BrassScripIcon size={13} />
                                <span>+{val}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* FOOTER BAR */}
        <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-[#242C3C] bg-[#0D111B] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#9AA5B8]">
            Purchased gear ships straight to your Hangar. Close to equip via{' '}
            <span className="font-mono-tabular text-[#CBD5E1]">Tab</span> before advancing.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1A2130] hover:bg-[#232C40] border border-[#333E54] text-xs sm:text-sm font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Return to Sky (Esc)
            </button>
            <button
              type="button"
              onClick={onDepartNextWave}
              className="min-h-[40px] px-5 py-2 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Depart · Next Wave
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BazaarOfferCard({
  offer,
  brassScrip,
  onBuy,
}: {
  offer: BazaarOffer;
  brassScrip: number;
  onBuy: () => void;
}) {
  const canAfford = brassScrip >= offer.price;
  const shortfall = Math.max(0, offer.price - brassScrip);

  const rarity =
    offer.weapon?.rarity ??
    offer.module?.rarity ??
    offer.cube?.rarity ??
    'standard';
  const itemLevel =
    offer.weapon?.itemLevel ??
    offer.module?.itemLevel ??
    offer.cube?.itemLevel ??
    1;
  const rarityMeta = RARITY_META[rarity];

  const cardBorder = offer.purchased
    ? 'border-emerald-500/35 bg-[#10181D]/80 opacity-75'
    : offer.isSpecialDeal
      ? 'border-[#F5B041]/80 bg-[#1B1712] ring-1 ring-[#F5B041]/25'
      : offer.isAceChase
        ? 'border-sky-400/65 bg-[#131B2A]'
        : `${rarityMeta.borderClass} bg-[#151B27]`;

  return (
    <div
      className={`rounded-lg border flex flex-col justify-between overflow-hidden transition-colors ${cardBorder}`}
    >
      <div>
        {/* Crisp single-line callout strip only for Special Deals & Ace-Grade Reserve */}
        {offer.isSpecialDeal ? (
          <div className="px-3 py-1 bg-[#2D1F0D] border-b border-[#F5B041]/40 flex items-center justify-between gap-2 text-[10px] font-mono-tabular font-semibold uppercase tracking-wide text-[#FDE047]">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 shrink-0" />
              Special Deal · Smuggled Import
            </span>
            {offer.isAceChase && <span className="text-sky-300">Ace</span>}
          </div>
        ) : offer.isAceChase ? (
          <div className="px-3 py-1 bg-sky-950/55 border-b border-sky-400/30 flex items-center justify-between gap-2 text-[10px] font-mono-tabular font-semibold uppercase tracking-wide text-sky-300">
            <span>Ace-Grade Reserve</span>
          </div>
        ) : null}

        <div className="p-3.5 space-y-2.5">
          {/* Header: Icon + Name + iLvl + Rarity */}
          <div className="flex items-start gap-2.5">
            {offer.weapon && (
              <WeaponIcon archetypeId={offer.weapon.archetypeId} size={36} />
            )}
            {offer.module && <ModuleIcon module={offer.module} size={34} />}
            {offer.cube && (
              <PowerCubeIcon type={offer.cube.cubeType} size={36} />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h3
                  className={`text-sm font-semibold truncate ${
                    rarity === 'standard' ? 'text-[#F4EFE6]' : rarityMeta.textClass
                  }`}
                >
                  {offer.weapon?.name ?? offer.module?.name ?? offer.cube?.name}
                </h3>
                <ItemLevelBadge level={itemLevel} size="xs" />
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                <span className={`font-medium ${rarityMeta.textClass}`}>
                  {rarityMeta.label}
                </span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span
                  className={
                    offer.module
                      ? KIND_ACCENTS[offer.module.kind]
                      : offer.cube
                        ? CUBE_TYPE_META[offer.cube.cubeType].textClass
                        : 'text-[#CBD5E1]'
                  }
                >
                  {getOfferSlotLabel(offer)}
                </span>
              </div>
            </div>
          </div>

          {/* Mechanical Specs */}
          <div className="pt-2 border-t border-[#222B3B]/80 text-xs space-y-1">
            {offer.weapon && <WeaponSpecs weapon={offer.weapon} />}
            {offer.module && <ModuleSpecs mod={offer.module} />}
            {offer.cube && <CubeSpecs cube={offer.cube} />}
          </div>
        </div>
      </div>

      {/* Footer Buy Button */}
      <div className="px-3.5 pb-3.5 pt-1">
        {offer.purchased ? (
          <div className="w-full min-h-[38px] px-3 py-1.5 rounded-md bg-emerald-950/55 border border-emerald-500/45 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            <span>Purchased · In Hangar</span>
          </div>
        ) : (
          <button
            type="button"
            aria-disabled={!canAfford}
            onClick={onBuy}
            className={`w-full min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              canAfford
                ? 'bg-[#D4A048] hover:bg-[#E4B45E] text-[#0B111E]'
                : 'bg-[#1A2130] hover:bg-[#1E2638] border border-[#2C3649] text-[#64748B]'
            }`}
          >
            {canAfford ? (
              <>
                <span>Buy</span>
                <span className="inline-flex items-center gap-1 font-mono-tabular font-bold">
                  <BrassScripIcon size={14} />
                  {offer.price.toLocaleString()}
                </span>
              </>
            ) : (
              <>
                <span>Need {shortfall.toLocaleString()} more</span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span className="inline-flex items-center gap-1 font-mono-tabular text-[#9AA5B8]">
                  <BrassScripIcon size={13} />
                  {offer.price.toLocaleString()}
                </span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

function WeaponSpecs({ weapon }: { weapon: WeaponItem }) {
  const lockedMods = Object.values(weapon.lockedSlots);
  return (
    <>
      <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
        {weapon.totalSlots} Slots · {weapon.baseStats.damageMult.toFixed(2)}× Dmg ·{' '}
        {weapon.baseStats.cadenceMult.toFixed(2)}× Rate
      </div>
      <div className="text-[11px] text-[#9AA5B8]">
        {lockedMods.length > 0 ? (
          <span>
            Locked:{' '}
            <span className="text-[#F5B041]">
              {lockedMods.map((m) => m.name).join(', ')}
            </span>
          </span>
        ) : (
          <span>{weapon.subtitle}</span>
        )}
      </div>
    </>
  );
}

function ModuleSpecs({ mod }: { mod: ModuleItem }) {
  const formatted = formatModuleStatLines(mod);
  return (
    <>
      <div className="font-mono-tabular text-[11px] text-[#CBD5E1] leading-snug">
        {formatted.coreLines.join(' · ')}
      </div>
      {formatted.bonusLines.length > 0 && (
        <div className="font-mono-tabular text-[10.5px] text-emerald-300 leading-snug">
          {formatted.bonusLines.join(' · ')}
        </div>
      )}
    </>
  );
}

function CubeSpecs({ cube }: { cube: PowerCubeItem }) {
  const cubeMeta = CUBE_TYPE_META[cube.cubeType];
  return (
    <>
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
        <span className={`font-semibold ${cubeMeta.textClass}`}>
          +{cube.primaryValue} {cubeMeta.label}
        </span>
        {!cube.synergy && (
          <span className="text-[#9AA5B8]">Plain +25% High-Output</span>
        )}
      </div>
      {cube.synergy && (
        <div className="flex items-start gap-1.5 text-[11px] leading-snug">
          <Star className="w-3 h-3 mt-0.5 fill-[#F5B041] text-[#F5B041] shrink-0" />
          <span className="min-w-0">
            <span className="text-[#F5B041]">{cube.synergy.conditionText}</span>
            <span aria-hidden="true" className="text-[#64748B] mx-1">→</span>
            <span className="font-mono-tabular text-emerald-300">
              {cube.synergy.bonusText}
            </span>
          </span>
        </div>
      )}
      {cube.affixLabel && (
        <div className="font-mono-tabular text-[10.5px] text-emerald-300 leading-snug">
          {cube.affixLabel}
        </div>
      )}
    </>
  );
}
