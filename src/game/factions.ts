/**
 * The Salvage Claims: the four warrant issuers (BOUNTY_FORGE_WORKSHOP.md §2–§3).
 *
 * Single source of truth for faction identity, voice and contract flavor. Phase 1
 * uses identity, crests, mark names and the `offer`/`accept`/`clear`/`fail`
 * voice pools. Phase 2 reads the rest:
 *  - `variantWeights` (writ roller in `warrantBoard.ts`; replaces `rollRandomBountyVariant`)
 *  - `specialtyTools` / `wildcardTool` (advertised payouts + faction pools, `factionToolPools.ts`)
 *  - `voice.rank_up` (Standing ranks 2–5)
 *  - `voice.slighted` / `voice.winback` (Contested Claims, §4.7)
 *
 * House style (`story.md` §1, workshop §2.4): no UI or RPG jargon in any line here.
 * `src/game/__tests__/factions.test.ts` lints every pool.
 */
import type { RadioSpeakerId } from './radioChatter';
import type { BountyBossKind, BountyPillar, BountyVariant, CraftOrbId } from './types';

export type FactionId = 'post' | 'underwriters' | 'treasury' | 'baron';

export const ALL_FACTION_IDS: readonly FactionId[] = [
  'post',
  'underwriters',
  'treasury',
  'baron',
];

/** SVG insignia crests rendered by `src/components/FactionCrest.tsx`. */
export type CrestId = FactionId | 'rook';

/**
 * Forge tool ids a faction can advertise. `graft` and `infusion_core` joined `CraftOrbId`
 * in save v5 (Phase 2); their effects ship with Forge v2 (Phase 3).
 */
export type FactionSpecialtyToolId = CraftOrbId;

/** Voice pools every faction must fill (3–4 lines each, `rank_up` is one line per rank 2–5). */
export type FactionCoreVoiceEvent = 'offer' | 'accept' | 'clear' | 'fail' | 'rank_up';
/** Contested Claims pools (§4.7). Optional in the type so endgame pillars can extend later. */
export type FactionExtendedVoiceEvent = 'slighted' | 'winback';
export type FactionVoiceEvent = FactionCoreVoiceEvent | FactionExtendedVoiceEvent;

export type FactionVoicePools = Record<FactionCoreVoiceEvent, readonly string[]> &
  Partial<Record<FactionExtendedVoiceEvent, readonly string[]>>;

/** Endgame pillars with their own offer/accept voice (§8.5, Phase 4). */
export type FactionEndgamePillar = Exclude<BountyPillar, 'dark'>;
export type FactionPillarVoiceEvent = 'offer' | 'accept';
/** 3 `offer` + 3 `accept` lines per endgame pillar, same house style as `voice`. */
export type FactionPillarVoicePools = Record<
  FactionEndgamePillar,
  Record<FactionPillarVoiceEvent, readonly string[]>
>;

export interface FactionSpec {
  id: FactionId;
  /** Full organisation name for UI headers. */
  name: string;
  /** Short diegetic name for character lines and compact chips ("the Post"). */
  shortName: string;
  /** Possessive used in flight-log stamps ("struck from the Underwriters' books"). */
  booksLabel: string;
  /** Issuer (the face) shown on contract cards and dossiers. */
  issuerName: string;
  issuerTitle: string;
  speakerId: RadioSpeakerId;
  crestId: CrestId;
  accentHex: string;
  /** Preferred contract types (§3). Sums to 100. Read by the writ roller (`warrantBoard.ts`). */
  variantWeights: Readonly<Partial<Record<BountyVariant, number>>>;
  /** Forge specialty (§3, §4.3). Advertised payouts and the ×3 faction pool (`factionToolPools.ts`). */
  specialtyTools: readonly FactionSpecialtyToolId[];
  /** Baron only: also advertises one random tool of any type. */
  wildcardTool?: boolean;
  /** Old `BOUNTY_VARIANT_LABELS[*].issuer` labels this faction absorbs. */
  absorbsLegacyIssuers: readonly string[];
  /** 12 flavored hull names. */
  markNames: readonly string[];
  /**
   * Lines may use `{mark}` (bare hull name, e.g. "Prudent Margin") which is
   * substituted by `formatFactionLine`. Write them so "the {mark}" reads naturally.
   */
  voice: FactionVoicePools;
  /** Pillar-flavored offer/accept lines for Final Maw and Eternal Light contracts (§8.5). */
  pillarVoice: FactionPillarVoicePools;
}

export const FACTIONS: Record<FactionId, FactionSpec> = {
  post: {
    id: 'post',
    name: 'Winghound Post',
    shortName: 'the Post',
    booksLabel: "the Post's books",
    issuerName: 'Postmistress Odile Fairweather',
    issuerTitle: 'Dispatch Desk, Winghound Post',
    speakerId: 'odile_fairweather',
    crestId: 'post',
    accentHex: '#E8735A',
    variantWeights: { standard: 45, stalker_hunt: 35, convoy_intercept: 10, double_boss: 10 },
    specialtyTools: ['add_socket', 'lock_upgrade_mod', 'remove_locked_mod'],
    absorbsLegacyIssuers: ['Anonymous Dockmaster', 'Cloudline Harbor Patrol'],
    markNames: [
      'Return to Sender',
      'Dead Letter',
      'Second Delivery',
      'Postage Due',
      'Special Delivery',
      'Forwarding Address',
      'Lost Parcel',
      'Registered Mail',
      'Night Route',
      'Missing Stamp',
      'Sealed Envelope',
      'First Class',
    ],
    pillarVoice: {
      maw: {
        offer: [
          'Even the trench gets post, No. 7. The {mark} is sitting on it.',
          'The deep sorting chute has jammed. Something called the {mark} is wedged in it.',
          'No route runs deeper than this one. Bring the {mark} back up for postage.',
        ],
        accept: [
          'Stamped for the trench. Write to me from down there, No. 7.',
          'Franked in deep-water wax. The {mark} will not hear you coming.',
          'Buster never flew this far down. Mind you come back up.',
        ],
      },
      light: {
        offer: [
          'Letters keep arriving from the glass cathedral, unpaid. The {mark} carries them.',
          'The Spire wants its own sorting office. The {mark} is running a rival one.',
          'Upward post for once, No. 7. The {mark} is overdue at the top.',
        ],
        accept: [
          'Stamped in gold leaf, just this once. Mind the glare up there.',
          'Franked for the Spire. The {mark} was last seen near the bell towers.',
          'Fly high and come home early, No. 7. The night bell still rings.',
        ],
      },
    },
    voice: {
      offer: [
        'Franked and sorted, No. 7. The {mark} is overdue for delivery.',
        'A route has opened below. The {mark} is flying it without a licence.',
        'The sorting office wants the {mark} returned to sender.',
        'One for your bag, No. 7. Mind the weather on this route.',
      ],
      accept: [
        'Stamped and logged, No. 7. The {mark} was last seen on your route.',
        'Your writ is franked. Bring the {mark} down and the books will balance.',
        'No. 7 always took the hard routes first. Glad that has not changed.',
        "Sealed in the Post's own wax. Serve it clean and be home by the night bell.",
      ],
      clear: [
        'Delivered. I have marked the {mark} returned to sender.',
        'Clean service, No. 7. The sorting office sends its regards.',
        "Route closed and logged. Buster's old desk would have liked that one.",
      ],
      fail: [
        'The {mark} slipped the route. The writ is void, but you are not.',
        "Undelivered, then. Come home in one piece and we'll sort the next one.",
        'Some letters never arrive the first time. Rest the wings, No. 7.',
      ],
      rank_up: [
        "Your name has moved up the sorting rack, No. 7. I've a personal matter for you.",
        'The counter is open to you now. Ask, and the Post will see what it can do.',
        'More writs served than anyone since Buster. The old routes are yours.',
        'Franked in gold, No. 7. You get first pick of every bag from now on.',
      ],
      slighted: [
        "Served it for someone else, did you? The Post remembers who franks its mail.",
        'A courier carries every bag, No. 7. Even ours.',
        "I'll file that under undelivered. Don't make a habit of it.",
      ],
      winback: [
        'Extra postage paid on this one, No. 7. The Post would like you back on its route.',
        "I've slipped something extra in the bag. Old routes, old friends.",
        'Franked twice, for your trouble. Come home to the Post.',
      ],
    },
  },
  underwriters: {
    id: 'underwriters',
    name: 'Cloudline Underwriters',
    shortName: 'the Underwriters',
    booksLabel: "the Underwriters' books",
    issuerName: 'Mr. Aldous Thrimble',
    issuerTitle: 'Senior Actuary, Cloudline Underwriters',
    speakerId: 'aldous_thrimble',
    crestId: 'underwriters',
    accentHex: '#7DD3FC',
    variantWeights: { double_boss: 40, standard: 30, boss_rush: 15, stalker_hunt: 15 },
    specialtyTools: ['reroll_mod', 'graft'],
    absorbsLegacyIssuers: ['Inter-Stratum Insurance Syndicate'],
    markNames: [
      'Prudent Margin',
      'Act of Weather',
      'Settled Claim',
      'Total Loss',
      'Fair Premium',
      'Due Diligence',
      'Salvage Rider',
      'Hull Clause',
      'Small Print',
      'Quiet Payout',
      'Reasonable Doubt',
      'Lapsed Policy',
    ],
    pillarVoice: {
      maw: {
        offer: [
          "We don't technically write policy this deep. The {mark} has forced an exception.",
          'The {mark} was declared lost at sea. The sea, regrettably, has returned it.',
          'An exposure below the trench floor. Our actuaries have asked to sit down.',
        ],
        accept: [
          'Splendid, and rather brave. Do keep the airframe in one piece down there.',
          "The firm's liability ends at the trench lip. Yours, I fear, does not.",
          'Noted. I have drafted a very small rider, purely for luck.',
        ],
      },
      light: {
        offer: [
          'The {mark} insured itself against acts of heaven. We find the claim excessive.',
          'A high-altitude exposure, No. 7. The premiums up there are dreadful.',
          'The Spire has filed a counterclaim on the {mark}. We should prefer to settle first.',
        ],
        accept: [
          'Excellent. Do mind the glass. Glass is very expensive to replace.',
          'Your acceptance is noted. The firm has never insured a cathedral before.',
          'Splendid. Return the {mark} to a total loss, ideally below the bell line.',
        ],
      },
    },
    voice: {
      offer: [
        'An exposure has come to our attention. The {mark} is flying again, regrettably.',
        'Our records list the {mark} as a total loss. It disagrees. Kindly settle the matter.',
        'A modest premium for a modest correction. One hull, sunk properly this time.',
        'The {mark} represents an unacceptable act of weather. We would be grateful.',
      ],
      accept: [
        'Splendid. The {mark} was paid out years ago. Do return it to that condition.',
        'Our policy is quite clear, No. 7. Lost hulls ought to remain lost.',
        'Your acceptance is noted. The firm values promptness above all things.',
      ],
      clear: [
        'The {mark} is a total loss once again. Our ledgers thank you.',
        'Claim settled. Payment is enclosed, promptly, as is our custom.',
        'Exposure closed. I shall sleep rather better tonight.',
      ],
      fail: [
        'Regrettable. The {mark} remains an open exposure. We shall revisit it.',
        'The firm has written off the attempt. Do take care of the airframe.',
        'An act of weather, we shall call it. No blame is attached.',
      ],
      rank_up: [
        'You have become a preferred risk, No. 7. There is a delicate file I should like you to see.',
        'The firm extends you a line of credit at our counter. Use it wisely.',
        'Our actuaries rate you the safest wager below the crust. I agree with them.',
        'Full indemnity, No. 7. Should a contract go badly, the firm will share the cost.',
      ],
      slighted: [
        'We noted your preference, No. 7. Regrettable, but noted.',
        'Another firm carried that risk, then. Our actuaries are quietly disappointed.',
        'A small exposure on our side. We shall price it in.',
      ],
      winback: [
        'We may have undervalued your exposure, No. 7. Kindly accept a revised premium.',
        'The firm has reconsidered its terms. Something extra is enclosed.',
        'A goodwill rider on this policy, No. 7. We should like your custom again.',
      ],
    },
  },
  treasury: {
    id: 'treasury',
    name: 'Sky-Treasury Audit Desk',
    shortName: 'the Treasury',
    booksLabel: "the Treasury's rolls",
    issuerName: 'Undersecretary Vellum Pike',
    issuerTitle: 'Audit Desk, Imperial Sky-Treasury',
    speakerId: 'vellum_pike',
    crestId: 'treasury',
    accentHex: '#C4B5FD',
    variantWeights: { convoy_intercept: 45, double_boss: 25, standard: 20, boss_rush: 10 },
    specialtyTools: ['upgrade_mod', 'infusion_core'],
    absorbsLegacyIssuers: ['Imperial Sky-Treasury Audit Desk'],
    markNames: [
      'Remittance',
      'Sovereign Lien',
      'Ninth Ledger',
      'Arrears',
      'Crown Assay',
      'Sealed Tender',
      'Debit Column',
      'Minted Promise',
      'Fiscal Quarter',
      'Revenue Stamp',
      'Audit Trail',
      'Bullion Standard',
    ],
    pillarVoice: {
      maw: {
        offer: [
          'Per directive: the trench floor is Crown territory. The {mark} owes duty on it.',
          'The {mark} is hauling unassessed salvage out of the Maw. Recover the remit.',
          'Memo, in triplicate: Crown plate was lost below. The {mark} found it first.',
        ],
        accept: [
          'Acceptance filed. The depth allowance is not, I note, any larger.',
          'Noted. The Crown expects the {mark} recovered, however far down it sits.',
          'Filed. Keep receipts. The trench does not issue them.',
        ],
      },
      light: {
        offer: [
          'The Spire glass is unassessed. The {mark} is assessing it without a licence.',
          'Per directive: every pane in that cathedral is Crown property until audited.',
          'The {mark} is carrying unassessed glass downhill. Recover it for the rolls.',
        ],
        accept: [
          'Acceptance filed. Assess nothing you cannot carry.',
          'Noted in triplicate. The Audit Desk will want an inventory of the cathedral.',
          'The Crown expects the {mark} struck from the rolls and the glass returned.',
        ],
      },
    },
    voice: {
      offer: [
        'Per directive: the {mark} carries Crown plate. Recover the remit.',
        'The {mark} is in arrears to the Treasury. Recovery is authorised.',
        'Memo attached, in triplicate. One hull, Crown property, to be brought down.',
        'The Audit Desk requires the {mark} struck from the rolls. Promptly.',
      ],
      accept: [
        'Acceptance filed. The {mark} is now your responsibility, per directive.',
        'Noted in triplicate. Do not lose the receipt.',
        'The Crown expects the {mark} recovered. The Crown does not expect excuses.',
      ],
      clear: [
        'The {mark} is struck from the rolls. Remittance processed.',
        'Recovery confirmed. The Audit Desk notes your efficiency without comment.',
        'Arrears settled. Your fee has been disbursed, less nothing.',
      ],
      fail: [
        'The {mark} remains in arrears. So, I note, does this writ.',
        'Recovery failed. The Treasury will refile at its convenience.',
        'Noted. The Crown keeps a long memory and a longer ledger.',
      ],
      rank_up: [
        'Your file has been upgraded, No. 7. A sensitive audit requires a courier.',
        'Requisition rights granted. The Desk will supply you, within reason.',
        'Clearance raised to the inner ledgers. Few hounds read these pages.',
        "Bullion grade, by directive. The Treasury's best plate is yours to temper.",
      ],
      slighted: [
        'Noted. The Crown does not forget who served whom.',
        'A competing claim was honoured. The Audit Desk has filed a memo.',
        'Your choice is entered in the ledger, No. 7. In ink.',
      ],
      winback: [
        'Per revised directive: an additional allowance is attached to this remit.',
        'The Desk has authorised a supplementary fee. Do not mistake it for warmth.',
        'An incentive, in triplicate. The Crown prefers its couriers loyal.',
      ],
    },
  },
  baron: {
    id: 'baron',
    name: "Gilded Baron's Off-Manifest Office",
    shortName: 'the Baron',
    booksLabel: "the Baron's private ledger",
    issuerName: 'The Gilded Baron',
    issuerTitle: 'Off-Manifest Office',
    speakerId: 'gilded_baron',
    crestId: 'baron',
    accentHex: '#FBBF24',
    variantWeights: { black_market_heist: 40, boss_rush: 35, standard: 15, double_boss: 10 },
    specialtyTools: ['tune_cube_synergy'],
    wildcardTool: true,
    absorbsLegacyIssuers: ['Unstamped Smuggler Guild', 'The Gilded Baron (Personal Grudge)'],
    markNames: [
      'Velvet Rebate',
      'Off-Manifest',
      'Cash on the Barrel',
      'Sweet Margin',
      'Back Door',
      'Second Ledger',
      'Gilded Handshake',
      'Quiet Cargo',
      'Fence Post',
      'Bent Scale',
      'Favour Owed',
      'Loaded Dice',
    ],
    pillarVoice: {
      maw: {
        offer: [
          'Deep-water job, hound. The {mark} is sitting on a stash I want.',
          'Nobody fences anything this far down. Except the {mark}. Fix that.',
          'The trench pays double if you come back. Bring me the {mark}.',
        ],
        accept: [
          'Handshake holds at any depth, hound. Bring something shiny up.',
          "Lovely. And if you don't come back, I keep your tab.",
          'Off the books and under the sea. My favourite kind of job.',
        ],
      },
      light: {
        offer: [
          'Gold windows, hound. The {mark} is selling them off cheap. Undercut it.',
          'Holy glass fetches a lovely price. The {mark} got there first.',
          "The Spire's full of rich pickings and the {mark} is picking them. Rude.",
        ],
        accept: [
          'Lovely. Bring me back a stained window. A small one.',
          "Handshake's binding, even up there. Mind the choir.",
          'Off the books and up the tower. Go on, then.',
        ],
      },
    },
    voice: {
      offer: [
        "Off-manifest job, hound. The {mark} owes me margin and won't pay up.",
        'Cash on the barrel for the {mark}. Nobody asks where it came from.',
        'Little grudge of mine, flying under Eclipse brass. Sink it and we split the freight.',
        'The {mark} undercut my prices. Bad manners. Fix them for me.',
      ],
      accept: [
        'Lovely. The {mark} never saw us coming, and it never will.',
        "Handshake's binding, hound. Bring back something shiny and we're square.",
        'Off the books and on your tab. Go on, then.',
      ],
      clear: [
        'The {mark} is scrap and my margins are healthy. Pleasure doing business.',
        "Freight's mine, fee's yours. Don't spend it all at my stall. Actually, do.",
        'Word travels fast down here. My rivals are already nervous.',
      ],
      fail: [
        'No refunds, hound. Not for you, not for me.',
        'The {mark} got clean away. My margins are weeping.',
        "Bad luck's bad business. Next one pays double. Probably.",
      ],
      rank_up: [
        "You've earned a peek at my private ledger, hound. Someone's been crossing me.",
        "Come round the back of the stall. The good table's open to you now.",
        "You're practically family. Family pays less. Slightly less.",
        'Preferred client, hound. Best rate below the crust, and only for you.',
      ],
      slighted: [
        "You took their coin over mine? I'm wounded, hound. Deeply. Financially.",
        'Fine, fine. Somebody else gets the freight. I keep a list, you know.',
        "Picked the other table, eh? My prices just went up. For you.",
      ],
      winback: [
        "Let's let bygones be bygones, hound. I've sweetened the pot.",
        'A little something extra on this job. Call it a friendship discount.',
        'Come back to the good table. First drink, and one extra crate, on me.',
      ],
    },
  },
};

/**
 * Legacy mapping from contract type to issuer (§3 "Absorbs" column). Since Phase 2 the
 * writ roller picks factions directly; this only backfills `factionId` on contracts saved
 * before factions existed (and dev-forced contracts).
 */
export const VARIANT_TO_FACTION: Record<BountyVariant, FactionId> = {
  standard: 'post', // Anonymous Dockmaster
  stalker_hunt: 'post', // Cloudline Harbor Patrol
  double_boss: 'underwriters', // Inter-Stratum Insurance Syndicate
  convoy_intercept: 'treasury', // Imperial Sky-Treasury Audit Desk
  boss_rush: 'baron', // The Gilded Baron (Personal Grudge)
  black_market_heist: 'baron', // Unstamped Smuggler Guild
};

export function getFactionForVariant(variant: BountyVariant): FactionId {
  return VARIANT_TO_FACTION[variant] ?? 'post';
}

export function isFactionId(value: unknown): value is FactionId {
  return typeof value === 'string' && (ALL_FACTION_IDS as readonly string[]).includes(value);
}

/** Hull class suffix from the contract's primary boss (§4.2). */
export const MARK_HULL_CLASS: Record<BountyBossKind, string> = {
  boss_zeppelin: 'refitted Armada dreadnought',
  boss_arachne: 'brood-carrier',
  boss_ignis: 'foundry cruiser',
  boss_purrdition: 'sanctum barge',
  boss_nyx_void: 'Eclipse flagship',
  boss_vault_king: 'treasury vault-ship',
  boss_maw_leviathan: 'trench leviathan',
};

export interface GeneratedMark {
  /** Bare hull name stored on the contract (`BountyContract.markName`). */
  name: string;
  /** Class suffix derived from the primary boss, e.g. "foundry cruiser". */
  hullClass: string;
}

/**
 * Picks a Named Mark for a contract. Deterministic for a given `rng`.
 * Only `name` is persisted; `hullClass` is re-derived from the boss when displayed.
 */
export function generateMarkName(
  factionId: FactionId,
  primaryBossKind: BountyBossKind,
  rng: () => number = Math.random
): GeneratedMark {
  const names = FACTIONS[factionId].markNames;
  const idx = Math.min(names.length - 1, Math.max(0, Math.floor(rng() * names.length)));
  return {
    name: names[idx],
    hullClass: MARK_HULL_CLASS[primaryBossKind] ?? MARK_HULL_CLASS.boss_zeppelin,
  };
}

export function getMarkHullClass(primaryBossKind: BountyBossKind): string {
  return MARK_HULL_CLASS[primaryBossKind] ?? MARK_HULL_CLASS.boss_zeppelin;
}

/** "the Prudent Margin, foundry cruiser" — for dossiers and contract cards. */
export function formatMarkWithClass(markName: string, primaryBossKind: BountyBossKind): string {
  return `the ${markName}, ${getMarkHullClass(primaryBossKind)}`;
}

/** Substitutes `{mark}` in a faction line. Falls back to "the hull" with no mark. */
export function formatFactionLine(line: string, markName?: string): string {
  if (!line.includes('{mark}')) return line;
  if (markName) return line.split('{mark}').join(markName);
  // "The {mark}" / "the {mark}" → "The hull" / "the hull"
  return line.split('{mark}').join('hull');
}

/**
 * Picks one line from a faction voice pool. For `rank_up`, pass `rank` (2–5)
 * to get that rank's line instead of a random one.
 */
export function pickFactionLine(
  factionId: FactionId,
  event: FactionVoiceEvent,
  options: { markName?: string; rng?: () => number; rank?: number } = {}
): string | null {
  const pool = FACTIONS[factionId].voice[event];
  if (!pool || pool.length === 0) return null;
  let line: string;
  if (event === 'rank_up' && typeof options.rank === 'number') {
    const idx = Math.max(0, Math.min(pool.length - 1, Math.floor(options.rank) - 2));
    line = pool[idx];
  } else {
    const rng = options.rng ?? Math.random;
    line = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  }
  return formatFactionLine(line, options.markName);
}

/**
 * Offer/accept line for a contract on `pillar`: the faction's pillar pool in the Final Maw and
 * the Eternal Light (§8.5), its regular pool in the Endless Dark.
 */
export function pickFactionPillarLine(
  factionId: FactionId,
  pillar: BountyPillar,
  event: FactionPillarVoiceEvent,
  options: { markName?: string; rng?: () => number } = {}
): string | null {
  if (pillar === 'dark') return pickFactionLine(factionId, event, options);
  const pool = FACTIONS[factionId].pillarVoice[pillar][event];
  if (!pool || pool.length === 0) return pickFactionLine(factionId, event, options);
  const rng = options.rng ?? Math.random;
  const line = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  return formatFactionLine(line, options.markName);
}

/** Flight-log stamp for the debrief (§4.2): "LOGGED: the Prudent Margin struck from the Underwriters' books." */
export function getFactionFlightLogStamp(
  factionId: FactionId,
  markName: string | undefined,
  cleared: boolean
): string {
  const faction = FACTIONS[factionId];
  const hull = markName ? `the ${markName}` : 'the marked hull';
  if (cleared) {
    return `LOGGED: ${hull} struck from ${faction.booksLabel}.`;
  }
  return `LOGGED: ${hull} slipped the writ. Still open on ${faction.booksLabel}.`;
}
