import { Check, Sparkles, Star } from 'lucide-react';
import type { BazaarOffer } from '../../game/bazaar';
import { CUBE_TYPE_META } from '../../game/defenseCatalog';
import {
  ModuleItem,
  PowerCubeItem,
  RARITY_META,
  WeaponItem,
} from '../../game/types';
import { BrassScripIcon } from '../BrassScripIcon';
import { PowerCubeIcon } from '../defense/CubeGlyph';
import {
  formatModuleStatLines,
  KIND_ACCENTS,
  KIND_LABELS,
} from '../hangar/moduleFormatting';
import { ModuleIcon } from '../hangar/ModuleIcon';
import { WeaponIcon } from '../hangar/WeaponIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';

function getOfferSlotLabel(offer: BazaarOffer): string {
  if (offer.slotKind === 'weapon') return 'Weapon Chassis';
  if (offer.slotKind === 'projectile') return 'Projectile';
  if (offer.slotKind === 'cube') return 'Power Cube';
  if (offer.module) return KIND_LABELS[offer.module.kind];
  return 'Support Module';
}

export interface BazaarOfferCardProps {
  offer: BazaarOffer;
  brassScrip: number;
  onBuy: () => void;
  showExtraDetails?: boolean;
}

export function BazaarOfferCard({
  offer,
  brassScrip,
  onBuy,
  showExtraDetails = false,
}: BazaarOfferCardProps) {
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
              <h3
                className={`text-sm font-semibold leading-snug break-words ${
                  rarity === 'standard' ? 'text-[#F4EFE6]' : rarityMeta.textClass
                }`}
              >
                {offer.weapon?.name ?? offer.module?.name ?? offer.cube?.name}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                <ItemLevelBadge level={itemLevel} size="xs" />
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
            {offer.weapon && (
              <WeaponSpecs
                weapon={offer.weapon}
                showExtraDetails={showExtraDetails}
              />
            )}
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

function WeaponSpecs({
  weapon,
  showExtraDetails,
}: {
  weapon: WeaponItem;
  showExtraDetails: boolean;
}) {
  const lockedMods = Object.values(weapon.lockedSlots);
  return (
    <>
      <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
        {weapon.totalSlots} {weapon.totalSlots === 1 ? 'Socket' : 'Sockets'}
        {showExtraDetails && (
          <>
            {' '}· {weapon.baseStats.damageMult.toFixed(2)}× Dmg ·{' '}
            {weapon.baseStats.cadenceMult.toFixed(2)}× Rate
          </>
        )}
      </div>
      <div className="text-[11px] text-[#9AA5B8]">
        {lockedMods.length > 0 ? (
          <span>
            Riveted:{' '}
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
          Bonus: {formatted.bonusLines.join(' · ')}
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
          <span className="text-[#9AA5B8]">High-Output (+25%)</span>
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
