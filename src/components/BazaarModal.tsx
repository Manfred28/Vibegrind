import { RefreshCw, Shuffle, Wrench } from 'lucide-react';
import { useState } from 'react';
import {
  BARON_BAZAAR_BACKDROP_URL,
  BazaarOffer,
  BazaarSession,
  BulkSalvageFilter,
  SalvageScope,
} from '../game/bazaar';
import { MAX_ACTIVE_BOUNTIES } from '../game/bounties';
import { getTotalCraftOrbCount } from '../game/craftOrbs';
import { SWAP_TABLE_MIN_TOOLS_TO_SHOW, type SwapOffer, type SwapRequest } from '../game/swapTable';
import {
  BazaarSpeechEvent,
  getBazaarRumorLine,
  PortraitMood,
  pickBazaarSpeechLine,
} from '../game/radioChatter';
import {
  CraftOrbInventory,
  ForgeNoteId,
  ModuleItem,
  PowerCubeItem,
  WeaponItem,
} from '../game/types';
import { SwapTableModal } from './SwapTableModal';
import { BazaarOfferCard } from './bazaar/BazaarOfferCard';
import { BazaarSalvagePanel } from './bazaar/BazaarSalvagePanel';
import { BountySealIcon } from './BountySealIcon';
import { BrassScripIcon } from './BrassScripIcon';
import { SpeakerPortrait } from './RadioChatterOverlay';
import { SpotlightTutorialOverlay } from './SpotlightTutorialOverlay';

interface BazaarModalProps {
  session: BazaarSession;
  brassScrip: number;
  activeBountiesCount: number;
  maxActiveBounties?: number;
  /** Sealed + pending writs held (Warrant Board cap applies to purchases, §4.1). */
  heldWrits?: number;
  maxHeldWrits?: number;
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  cargo: ModuleItem[];
  cubeCargo: PowerCubeItem[];
  onBuyOffer: (offerId: string) => void;
  onBuyWarrant?: () => void;
  onReroll: () => void;
  onScrapWeapon: (weaponId: string) => void;
  onScrapModule: (moduleId: string) => void;
  onScrapCube: (cubeId: string) => void;
  onToggleWeaponLock?: (weaponId: string) => void;
  onToggleModuleLock?: (moduleId: string) => void;
  onToggleCubeLock?: (cubeId: string) => void;
  onBulkScrap: (
    scope: SalvageScope,
    filter: BulkSalvageFilter
  ) => { count: number; scrip: number };
  onClose: () => void;
  onDepartNextWave: () => void;
  showExtraDetails?: boolean;
  showBountyShopTutorial?: boolean;
  onDismissBountyShopTutorial?: () => void;
  onSkipBountyTutorial?: () => void;
  /** Swap Table (Forge v2 §6.3): shown once the player owns 3+ Forge Tools. */
  craftOrbs?: CraftOrbInventory;
  forgeNotes?: readonly ForgeNoteId[];
  preferredClient?: boolean;
  onForgeSwap?: (offer: SwapOffer, request: SwapRequest) => { ok: boolean; message: string };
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

export function BazaarModal({
  session,
  brassScrip,
  activeBountiesCount,
  maxActiveBounties = MAX_ACTIVE_BOUNTIES,
  heldWrits = 0,
  maxHeldWrits = 5,
  weapons,
  equippedWeapon,
  cargo,
  cubeCargo,
  onBuyOffer,
  onBuyWarrant,
  onReroll,
  onScrapWeapon,
  onScrapModule,
  onScrapCube,
  onToggleWeaponLock,
  onToggleModuleLock,
  onToggleCubeLock,
  onBulkScrap,
  onClose,
  onDepartNextWave,
  showExtraDetails = false,
  showBountyShopTutorial = false,
  onDismissBountyShopTutorial,
  onSkipBountyTutorial,
  craftOrbs,
  forgeNotes = [],
  preferredClient = false,
  onForgeSwap,
}: BazaarModalProps) {
  const [activeTab, setActiveTab] = useState<'shelves' | 'salvage'>('shelves');
  const [swapOpen, setSwapOpen] = useState(false);
  const showSwapTable =
    Boolean(craftOrbs && onForgeSwap) &&
    getTotalCraftOrbCount(craftOrbs!) >= SWAP_TABLE_MIN_TOOLS_TO_SHOW;
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [baronLine, setBaronLine] = useState<string>(() =>
    pickBazaarSpeechLine('open')
  );
  const [baronEvent, setBaronEvent] = useState<BazaarSpeechEvent>('open');

  const sayBaron = (event: BazaarSpeechEvent) => {
    setBaronEvent(event);
    setBaronLine((prev) => pickBazaarSpeechLine(event, prev));
  };

  const rumorLine = getBazaarRumorLine(session.actNumber, session.areaLevel);

  const baronMood: PortraitMood =
    baronEvent === 'buy' || baronEvent === 'buy_special'
      ? 'proud'
      : baronEvent === 'broke'
        ? 'alert'
        : 'smug';

  const salvageableWeapons = weapons.filter((w) => w.id !== equippedWeapon.id);
  const totalSalvageable =
    salvageableWeapons.length + cargo.length + cubeCargo.length;
  const rerollsLeft = Math.max(0, session.maxRerolls - session.rerollsUsed);
  const canReroll = rerollsLeft > 0 && brassScrip >= session.rerollCost;
  const unpurchasedCount = session.offers.filter((o) => !o.purchased).length;

  const handleBuyOffer = (offer: BazaarOffer) => {
    if (brassScrip < offer.price) {
      sayBaron('broke');
      return;
    }
    onBuyOffer(offer.id);
    sayBaron(offer.isSpecialDeal ? 'buy_special' : 'buy');
  };

  const writCaseFull = heldWrits >= maxHeldWrits;
  const handleBuyWarrant = () => {
    const warrant = session.warrantOffer;
    if (!warrant || warrant.purchased || !onBuyWarrant) return;
    if (writCaseFull) return;
    if (brassScrip < warrant.price) {
      sayBaron('broke');
      return;
    }
    onBuyWarrant();
    if (showBountyShopTutorial) {
      onDismissBountyShopTutorial?.();
    }
    sayBaron('buy_special');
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

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070B14] p-0 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Gilded Baron Bazaar"
    >
      <div className="w-full h-full flex flex-col rounded-none bg-[#121620] border-0 overflow-hidden">
        {/* BESPOKE PAINTED HERO BANNER WITH AMBIENT LANTERN GLOW & SPARKLING GOLD GLINTS */}
        <div className="relative shrink-0 overflow-hidden border-b border-[#D4A048]/35 bg-[#19130D]">
          <div className="relative min-h-[144px] sm:min-h-[205px] w-full overflow-hidden flex flex-col justify-end">
            {!backdropFailed ? (
              <img
                src={BARON_BAZAAR_BACKDROP_URL}
                alt="The Gilded Baron lounging atop a gleaming mountain of gold coins inside his flying cargo bazaar"
                referrerPolicy="no-referrer"
                onError={() => setBackdropFailed(true)}
                className="pointer-events-none absolute inset-0 w-full h-full object-cover object-[50%_40%]"
              />
            ) : (
              <div
                className="pointer-events-none absolute inset-0 w-full h-full"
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

            {/* Bottom Header Overlay: Title + Live Purse + Restock & Quick Salvage Controls */}
            <div className="relative z-10 px-3.5 sm:px-6 pb-3 pt-10 sm:pt-14 flex flex-wrap items-end justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <div className="text-[10.5px] sm:text-[11px] font-mono-tabular uppercase tracking-wider text-[#F5B041]">
                  Act {session.actNumber}-{session.stageIndex} · Smuggled Cargo
                </div>
                <h2 className="font-display text-xl sm:text-3xl font-bold text-[#F4EFE6] leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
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

                {showSwapTable && (
                  <button
                    type="button"
                    onClick={() => setSwapOpen(true)}
                    title="Trade unwanted Forge Tools with the Baron"
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap bg-[#171E2D]/95 hover:bg-[#222C42] border-[#D4A048]/50 hover:border-[#F5B041] text-[#F4EFE6] cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-[#F5B041]" />
                    <span>Swap Table</span>
                  </button>
                )}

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
              mood={baronMood}
              speaking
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
              <p className="mt-1 text-[11px] italic text-[#C8B99D]/90 leading-snug">
                <span className="not-italic font-mono-tabular uppercase tracking-wide text-[10px] text-[#D4A048]/90 mr-1.5">
                  Word down the shaft:
                </span>
                {rumorLine}
              </p>
            </div>
          </div>
        </div>

        {/* MAIN CONTENT: 6-SLOT SHELF OR QUICK SALVAGE */}
        <div className="flex-1 overflow-y-auto hangar-scroll px-4 sm:px-6 py-4">
          {activeTab === 'shelves' ? (
            <div className="space-y-3.5">
              {session.warrantOffer && onBuyWarrant && (
                <div
                  data-tutorial-target="bazaar-warrant-offer"
                  className="rounded-lg bg-[#1A1320] border border-rose-500/55 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <BountySealIcon
                      variant="standard"
                      className="w-9 h-9 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-[#F4EFE6]">
                          Sealed Writ
                        </span>
                        {session.warrantOffer.price === 0 &&
                          !session.warrantOffer.purchased && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-[10px] font-mono-tabular font-bold uppercase tracking-wide text-emerald-200">
                              First Warrant Free
                            </span>
                          )}
                        <span className="text-[10.5px] font-mono-tabular uppercase tracking-wide text-rose-300">
                          Endless Dark Exclusive · Writs {heldWrits}/{maxHeldWrits} · {activeBountiesCount}/{maxActiveBounties} Active
                        </span>
                      </div>
                      <p className="text-xs text-[#CBD5E1] mt-0.5 leading-snug">
                        Adds a writ to your Warrant Board. Unseal it on the Campaign Map to choose 1 of 3 contracts, each advertising a guaranteed Forge tool plus 2–4 high-tier drops (strongbox: kept only if you clear the run).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={
                      session.warrantOffer.purchased ||
                      writCaseFull
                    }
                    onClick={handleBuyWarrant}
                    className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      session.warrantOffer.purchased
                        ? 'bg-[#1D2432] border border-emerald-400/45 text-emerald-300 cursor-not-allowed'
                        : writCaseFull
                          ? 'bg-[#1D2432] border border-[#334155] text-[#9AA5B8] cursor-not-allowed'
                          : session.warrantOffer.price === 0
                            ? 'bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/70 text-[#FFFBEB] cursor-pointer'
                            : brassScrip >= session.warrantOffer.price
                              ? 'bg-rose-600 hover:bg-rose-500 border border-amber-300/60 text-[#FFFBEB] cursor-pointer'
                              : 'bg-[#261924] border border-rose-500/35 text-rose-200/75 cursor-pointer'
                    }`}
                  >
                    {session.warrantOffer.purchased ? (
                      <span>Writ Added to Board</span>
                    ) : writCaseFull ? (
                      <span>Writ Case Full ({maxHeldWrits})</span>
                    ) : session.warrantOffer.price === 0 ? (
                      <>
                        <span>Claim Writ</span>
                        <span className="font-mono-tabular font-bold uppercase text-[#FEF08A]">
                          FREE
                        </span>
                      </>
                    ) : (
                      <>
                        <span>Buy Writ</span>
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-[#FDE047]">
                          <BrassScripIcon size={13} />
                          {session.warrantOffer.price.toLocaleString()}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {session.offers.map((offer) => (
                  <BazaarOfferCard
                    key={offer.id}
                    offer={offer}
                    brassScrip={brassScrip}
                    onBuy={() => handleBuyOffer(offer)}
                    showExtraDetails={showExtraDetails}
                  />
                ))}
              </div>
            </div>
          ) : (
            <BazaarSalvagePanel
              areaLevel={session.areaLevel}
              salvageableWeapons={salvageableWeapons}
              cargo={cargo}
              cubeCargo={cubeCargo}
              onScrapWeapon={onScrapWeapon}
              onScrapModule={onScrapModule}
              onScrapCube={onScrapCube}
              onToggleWeaponLock={onToggleWeaponLock}
              onToggleModuleLock={onToggleModuleLock}
              onToggleCubeLock={onToggleCubeLock}
              onBulkScrap={onBulkScrap}
              onSalvageSpeech={() => sayBaron('salvage')}
            />
          )}
        </div>

        {/* FOOTER BAR */}
        <div className="shrink-0 px-3.5 sm:px-6 py-2.5 sm:py-3 border-t border-[#242C3C] bg-[#0D111B] flex flex-wrap items-center justify-between gap-2.5">
          <div className="hidden sm:block text-xs text-[#9AA5B8]">
            Purchased gear ships straight to your Hangar. Close to equip via{' '}
            <span className="font-mono-tabular text-[#CBD5E1]">Tab</span> before advancing.
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg bg-[#1A2130] hover:bg-[#232C40] border border-[#333E54] text-xs sm:text-sm font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Return to Sky <span className="hidden sm:inline">(Esc)</span>
            </button>
            <button
              type="button"
              onClick={onDepartNextWave}
              className="flex-1 sm:flex-none min-h-[40px] px-4 sm:px-5 py-2 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Depart · Next Wave
            </button>
          </div>
        </div>
      </div>

      {/* BOUNTY WARRANT SHOP TUTORIAL (First Endless Dark Bazaar) */}
      <SpotlightTutorialOverlay
        active={
          showBountyShopTutorial &&
          Boolean(session.warrantOffer) &&
          activeTab === 'shelves'
        }
        targetSelector='[data-tutorial-target="bazaar-warrant-offer"]'
        stepLabel="Endless Dark · Bounty Warrants"
        title={
          session.warrantOffer?.price === 0
            ? 'Your First Sealed Writ Is Free!'
            : 'Sealed Writs'
        }
        body={
          session.warrantOffer?.price === 0
            ? "The Baron is handing over your first Sealed Writ for free. After this run, open the Warrant Board on your Campaign Chart, unseal the writ and pick 1 of 3 contracts from rival issuers. Each one names its guaranteed Forge tool up front, plus 2–4 high-iLvl drops with exclusive Sky Warden odds."
            : "Sealed Writs go to your Warrant Board. Unseal one on the Campaign Chart to choose 1 of 3 contracts from rival issuers, each advertising a guaranteed Forge tool plus 2–4 high-iLvl drops with exclusive Sky Warden odds."
        }
        detailNote="Locked loadout · 1 attempt: everything collected during a Bounty is held in the strongbox and is ONLY kept if you clear the run. Defeat or retreat forfeits it."
        ctaLabel="Got It"
        onCta={() => onDismissBountyShopTutorial?.()}
        onSkip={() => (onSkipBountyTutorial ?? onDismissBountyShopTutorial)?.()}
        accent="rose"
        zIndexClass="z-50"
      />
      {swapOpen && craftOrbs && onForgeSwap && (
        <SwapTableModal
          craftOrbs={craftOrbs}
          notes={forgeNotes}
          preferredClient={preferredClient}
          onSwap={onForgeSwap}
          onClose={() => setSwapOpen(false)}
        />
      )}
    </div>
  );
}
