/**
 * Case Files, Rook's arc and Warrant No. 7 (BOUNTY_FORGE_WORKSHOP.md §5, Phase 5).
 *
 * Authored contracts reuse the variant + mutator engine with fixed parameters. Every function
 * here is pure: React wiring lives in `useSortieLoadout.ts`, the board UI in
 * `WarrantBoardModal.tsx`, the launch dossier in `WarrantDossierModal.tsx`.
 *
 * Posting is **derived**, not stored: a step is "posted" (a free pending offer on the Warrant
 * Board, no writ needed) whenever its gate is met, the previous step is cleared and it isn't
 * already an active contract. Only progress (`warrantBoard.caseFiles`, `rival.arcComplete`,
 * `capstoneComplete`) is persisted, so posting can never desync from the save.
 *
 * House style (`story.md` §1, workshop §2.4): no game jargon in any line. Lines live here and are
 * linted by `src/game/__tests__/factions.test.ts` (case-file block).
 */
import {
  createBountyContract,
  getCompatibleSecondaryMutators,
  getEligibleMutatorsForVariant,
  isIncompatiblePillarMutator,
  nextBountyUid,
} from './bounties';
import { getCurrencyLevelScale, roundScrip } from './bazaar';
import type { CrestId, FactionId } from './factions';
import type { RadioSpeakerId } from './radioChatter';
import type {
  BountyBossKind,
  BountyContract,
  BountyMutatorId,
  BountyVariant,
  CraftOrbId,
  ForgeNoteId,
  RookArcRole,
  WarrantBoardState,
} from './types';

// ==================== TYPES ====================

export type CaseFileId =
  | 'post_dead_letters'
  | 'underwriters_act_of_weather'
  | 'treasury_in_triplicate'
  | 'baron_off_the_books'
  | 'rival_calloways_ante'
  | 'capstone_warrant_7';

export type CaseFileKind = 'faction' | 'rival' | 'capstone';

export interface CaseLine {
  speaker: RadioSpeakerId;
  text: string;
}

export interface CaseStepSpec {
  id: string;
  index: 1 | 2 | 3;
  title: string;
  /** Faction rank needed (R2/R3/R4). Rival and capstone steps use 0 (their own gates apply). */
  requiredRank: number;
  /** A fixed stage id, or `'frontier'`: the highest cleared Endless Dark stage at post time. */
  stageId: string | 'frontier';
  /** Fixed stages fall back to these when another contract already sits on the first choice. */
  stageFallbacks?: readonly string[];
  variant: BountyVariant;
  /** Primary mutator, plus an optional fixed second one (live from wave 1). */
  mutatorIds: readonly [BountyMutatorId] | readonly [BountyMutatorId, BountyMutatorId];
  /** Capstone: the pilot picks the second mutator from 3 candidates at accept time. */
  chooseSecondaryMutator?: boolean;
  markName: string;
  dossierLaunch: readonly CaseLine[];
  debriefClear: readonly CaseLine[];
  firstClearReward: { tools: readonly CraftOrbId[]; scrip?: number };
  // Authored engine options (sanitized on the contract, see `sanitizeBountyContracts`).
  companionBossKind?: BountyBossKind;
  bossRushKinds?: readonly BountyBossKind[];
  finaleBossKind?: BountyBossKind;
  bossEvolutionTiers?: Partial<Record<BountyBossKind, 1 | 2 | 3 | 4 | 5>>;
  bossHpScales?: Partial<Record<BountyBossKind, number>>;
  heistPreDoubled?: boolean;
  rookArc?: RookArcRole;
}

export interface CaseFileSpec {
  id: CaseFileId;
  kind: CaseFileKind;
  /** Issuer: Standing (+25 per clear) and the dossier crest. Rook's file and the capstone are the Post's. */
  factionId: FactionId;
  crestId: CrestId;
  title: string;
  /** One-line hook on the Case Files panel. */
  teaser: string;
  /** Shown once the file is complete (the reveal, re-readable on the panel). */
  revealSummary: string;
  /** Three steps for issuer and rival files; one for the capstone. */
  steps: readonly CaseStepSpec[];
  rewardForgeNoteId?: ForgeNoteId;
}

// ==================== CONSTANTS ====================

/** `maw-5` counts as reached once M-4 is cleared (the pilot has flown to its threshold). */
export const CAPSTONE_STAGE_ID = 'maw-5';
export const CAPSTONE_REACH_BEST_DEPTH = 4;
/** Rook's arc also opens after this many Rook encounters (§5.3). */
export const ROOK_ARC_ENCOUNTER_TRIGGER = 5;
/** Baron step that opens Rook's arc when cleared (§5.3). */
export const ROOK_ARC_BARON_STEP_ID = 'baron_2';
/** Board line on the sealed capstone pin (§5.4). */
export const CAPSTONE_SEALED_LINE = 'Serve at the bottom of the dark.';
export const CAPSTONE_SECONDARY_CHOICES = 3;

const CASE_SCRIP_BASE: Record<1 | 2 | 3, number> = { 1: 150, 2: 220, 3: 320 };

// ==================== THE FILES ====================

const odile = (text: string): CaseLine => ({ speaker: 'odile_fairweather', text });
const thrimble = (text: string): CaseLine => ({ speaker: 'aldous_thrimble', text });
const pike = (text: string): CaseLine => ({ speaker: 'vellum_pike', text });
const baron = (text: string): CaseLine => ({ speaker: 'gilded_baron', text });
const rook = (text: string): CaseLine => ({ speaker: 'rook_calloway', text });
const barnaby = (text: string): CaseLine => ({ speaker: 'barnaby', text });

export const CASE_FILES: Record<CaseFileId, CaseFileSpec> = {
  post_dead_letters: {
    id: 'post_dead_letters',
    kind: 'faction',
    factionId: 'post',
    crestId: 'post',
    title: 'Dead Letters',
    teaser: "Mail-sacks from Buster's last route turned up lashed inside a refitted Armada hull.",
    revealSummary:
      "Buster's route ledger: every stop crossed off but one. \"No. 7: serve at the bottom of the dark.\"",
    rewardForgeNoteId: 'rivet_reclaim',
    steps: [
      {
        id: 'post_1',
        index: 1,
        title: 'Return to Sender',
        requiredRank: 2,
        stageId: 'act1-4',
        stageFallbacks: ['act1-3', 'act1-2', 'act1-1'],
        variant: 'standard',
        mutatorIds: ['crosswind'],
        markName: 'Return to Sender',
        dossierLaunch: [
          odile('A salvage barge came up the Armada lanes with mail-sacks lashed to its ribs. Our sacks, No. 7.'),
          odile("The franking is twelve years old. That was Buster's last route."),
          barnaby("Then whoever flies that hull has his mail. I'll go and ask nicely."),
        ],
        debriefClear: [
          odile('Three sacks recovered, water-stained but legible. The rest went down a chute before you arrived.'),
          odile('The barge was a decoy. Someone wanted those sacks moved, not found.'),
          barnaby('Who steals twelve-year-old mail?'),
        ],
        firstClearReward: { tools: ['add_socket'] },
      },
      {
        id: 'post_2',
        index: 2,
        title: 'The Courier-Killer',
        requiredRank: 3,
        stageId: 'frontier',
        variant: 'stalker_hunt',
        mutatorIds: ['emp_squall'],
        markName: 'Dead Letter',
        dossierLaunch: [
          odile("There's a courier-killer working the deep lanes. It shadows the Post's routes and takes the sacks."),
          odile('It flies through squall fronts the way my clerks walk through rain. Keep your copper dry.'),
          barnaby("Something hunting couriers. Good thing I'm the kind that bites back."),
        ],
        debriefClear: [
          odile('The courier-killer carried a manifest. Every sack it took was bound for one sorting hull.'),
          odile('A sorting hull, No. 7. Somebody down there is running a post office of their own.'),
        ],
        firstClearReward: { tools: ['lock_upgrade_mod', 'remove_locked_mod'] },
      },
      {
        id: 'post_3',
        index: 3,
        title: 'The Sorting Hull',
        requiredRank: 4,
        stageId: 'frontier',
        variant: 'convoy_intercept',
        mutatorIds: ['ace_squadron'],
        markName: 'Night Route',
        dossierLaunch: [
          odile('We found the sorting hull. Eclipse plate over an old Armada frame, escorted like a royal wedding.'),
          odile("Crack its cargo pods. Whatever is left of Buster's route will be inside."),
          barnaby("The last delivery he never finished. I'll finish it."),
        ],
        debriefClear: [
          odile("Buster's route ledger was in the third pod. I knew his handwriting before I opened it."),
          odile("Every stop is crossed off but the last. 'No. 7: serve at the bottom of the dark.'"),
          odile('Tucked behind it was a workshop page. I think it belongs on your bench, not my desk.'),
          barnaby("Bottom of the dark. Of course he left the hard part for last."),
        ],
        firstClearReward: { tools: ['add_socket', 'lock_upgrade_mod'] },
      },
    ],
  },

  underwriters_act_of_weather: {
    id: 'underwriters_act_of_weather',
    kind: 'faction',
    factionId: 'underwriters',
    crestId: 'underwriters',
    title: 'Act of Weather',
    teaser: 'Six Armada hulls were paid out as lost to weather. Some of them are flying again.',
    revealSummary:
      'Mme. Vesper, who filed fifteen salvage claims with the Underwriters, is Arch-Baroness Nyx. The sky has been paying for her refits.',
    rewardForgeNoteId: 'graftwork',
    steps: [
      {
        id: 'underwriters_1',
        index: 1,
        title: 'Flying Claims',
        requiredRank: 2,
        stageId: 'frontier',
        variant: 'double_boss',
        mutatorIds: ['overcharged_munitions'],
        markName: 'Act of Weather',
        dossierLaunch: [
          thrimble('Six Armada hulls were declared lost to weather. We paid every claim promptly. Two of them are flying again.'),
          thrimble('A flying claim is an embarrassment to the actuarial profession. Kindly correct the record.'),
          barnaby('Two ghosts with fresh paint. Understood.'),
        ],
        debriefClear: [
          thrimble('Both hulls recovered as wreckage, which is how our ledger prefers them.'),
          thrimble('Regrettably, their refit papers name a broker we have never heard of. I find that unsettling.'),
        ],
        firstClearReward: { tools: ['reroll_mod'] },
      },
      {
        id: 'underwriters_2',
        index: 2,
        title: 'Settled Claims',
        requiredRank: 3,
        stageId: 'frontier',
        variant: 'boss_rush',
        mutatorIds: ['armored_fleet'],
        markName: 'Settled Claim',
        dossierLaunch: [
          thrimble('Three more hulls, plated heavier than any refit should be. Someone spent a great deal on our losses.'),
          thrimble('The premium on this sortie is high. I have priced it accordingly.'),
          barnaby('Heavier plate just means a bigger dent.'),
        ],
        debriefClear: [
          thrimble('The same broker signed for all three hulls. A Mme. Vesper, in care of the deep lanes.'),
          thrimble('We hold no policy in the name of Vesper. And yet she has filed fourteen salvage claims with us.'),
        ],
        firstClearReward: { tools: ['reroll_mod', 'graft'] },
      },
      {
        id: 'underwriters_3',
        index: 3,
        title: 'The Fifteenth Claim',
        requiredRank: 4,
        stageId: 'frontier',
        variant: 'double_boss',
        mutatorIds: ['volatile_elites'],
        companionBossKind: 'boss_nyx_void',
        markName: 'Prudent Margin',
        dossierLaunch: [
          thrimble('Mme. Vesper has filed a fifteenth claim. The hull flies with a very fast flagship in Eclipse colours.'),
          thrimble('I would describe the exposure as total. I would also describe your fee as generous.'),
          barnaby('Eclipse colours. I know exactly whose flagship that is.'),
        ],
        debriefClear: [
          thrimble('The flagship log was signed in a careful, familiar hand. Mme. Vesper is Arch-Baroness Nyx.'),
          thrimble('She has been selling her salvage back to us as insured wreckage. We have been paying for her yards.'),
          thrimble("Among her papers was a page of workshop notes filed under your uncle's name. Consider it a settlement."),
          barnaby("Nyx was billing the sky for her own refits. That's almost impressive."),
        ],
        firstClearReward: { tools: ['graft', 'reroll_mod'] },
      },
    ],
  },

  treasury_in_triplicate: {
    id: 'treasury_in_triplicate',
    kind: 'faction',
    factionId: 'treasury',
    crestId: 'treasury',
    title: 'In Triplicate',
    teaser: "Pike is auditing Ignis's brass shipments. They are flowing down to Nyx's yards.",
    revealSummary:
      "The Imperial Sky-Treasury sold Nyx the plate for eleven years. The Crown's own brass is bolted onto the stolen hulls.",
    rewardForgeNoteId: 'infusion',
    steps: [
      {
        id: 'treasury_1',
        index: 1,
        title: 'Undeclared Brass',
        requiredRank: 2,
        stageId: 'frontier',
        variant: 'convoy_intercept',
        mutatorIds: ['canyon_corridor'],
        markName: 'Remittance',
        dossierLaunch: [
          pike('Per directive, the Audit Desk is reviewing brass leaving the Foundry for undeclared destinations.'),
          pike('A convoy moves through the storm canyons tonight. Intercept it and open the pods. In triplicate, if possible.'),
          barnaby("I'll settle for opening them once."),
        ],
        debriefClear: [
          pike("The pods held finished Eclipse plate stamped with Foundry marks. Ignis's brass is going down, not up."),
          pike('The bills of lading are forged. Badly. Somebody expected nobody to check.'),
        ],
        firstClearReward: { tools: ['upgrade_mod'] },
      },
      {
        id: 'treasury_2',
        index: 2,
        title: 'Escort Paid in Scrip',
        requiredRank: 3,
        stageId: 'frontier',
        variant: 'convoy_intercept',
        mutatorIds: ['flak_barrage'],
        markName: 'Sovereign Lien',
        dossierLaunch: [
          pike('A second convoy, under flak cover this time. The escort was paid in Treasury scrip.'),
          pike("That is irregular. Recover the pods and the paymaster's ledger."),
          barnaby('Crown money flying guns for a smuggling run. That is irregular.'),
        ],
        debriefClear: [
          pike('The ledger names an approving officer. The signature is redacted, which only the Treasury may do.'),
          pike('I have requested the unredacted copy. I expect the request to be refused.'),
        ],
        firstClearReward: { tools: ['upgrade_mod', 'upgrade_mod'] },
      },
      {
        id: 'treasury_3',
        index: 3,
        title: 'Audit Closed',
        requiredRank: 4,
        stageId: 'frontier',
        variant: 'standard',
        mutatorIds: ['armored_fleet'],
        finaleBossKind: 'boss_vault_king',
        markName: 'Ninth Ledger',
        dossierLaunch: [
          pike('My request was refused. Then my audit was closed by order of the Grand Sovereign himself.'),
          pike('His vault-ship is flying to the frontier to bury the evidence, and possibly me. I would prefer neither.'),
          barnaby("Shooting down the Treasury's own vault. Are you sure about this, Pike?"),
          pike('Quite sure. It is all in triplicate.'),
        ],
        debriefClear: [
          pike('The vault held the original contract. The Treasury sold Nyx the plate, at a handsome margin, eleven years running.'),
          pike('There was also a page of workshop notes in the strongroom, filed as seized property. I am releasing it to you.'),
          pike('I shall be submitting my resignation in triplicate.'),
          barnaby('So the Crown paid for her refits. Somebody upstairs is going to be very embarrassed.'),
        ],
        firstClearReward: { tools: ['upgrade_mod', 'infusion_core'] },
      },
    ],
  },

  baron_off_the_books: {
    id: 'baron_off_the_books',
    kind: 'faction',
    factionId: 'baron',
    crestId: 'baron',
    title: 'Off the Books',
    teaser: 'The Gilded Baron wants revenge on a rival fence. He will cheat you twice along the way.',
    revealSummary:
      'The rival fence pays Rook Calloway on retainer, and the fence is paid in Eclipse brass from somewhere deeper.',
    rewardForgeNoteId: 'swap_ledger',
    steps: [
      {
        id: 'baron_1',
        index: 1,
        title: 'A Rival Fence',
        requiredRank: 2,
        stageId: 'frontier',
        variant: 'black_market_heist',
        mutatorIds: ['bounty_rival'],
        markName: 'Velvet Rebate',
        dossierLaunch: [
          baron('A rival fence has been cutting into my margin. He runs his freight with a hired hound for cover.'),
          baron('Grab the cargo, and shoot his hound if he shows. Cash on the barrel, my friend.'),
          barnaby('A hired hound. Black racer, by any chance?'),
        ],
        debriefClear: [
          baron('Lovely work. I have deducted a small handling fee. And a second, smaller handling fee.'),
          baron("The fence's freight was all Eclipse fittings, if you're curious. Very off-manifest."),
          barnaby("Two fees on one job. I'm counting next time."),
        ],
        firstClearReward: { tools: ['tune_cube_synergy'] },
      },
      {
        id: 'baron_2',
        index: 2,
        title: 'Three Bruisers',
        requiredRank: 3,
        stageId: 'frontier',
        variant: 'boss_rush',
        mutatorIds: ['ricochet_walls'],
        markName: 'Off-Manifest',
        dossierLaunch: [
          baron("The fence keeps three bruisers on retainer. Knock them down in a row and he'll have to deal with me."),
          baron('The walls in that lane bounce shot about. Think of it as a discount on ammunition.'),
          barnaby('Three heavies for one fence. Your discounts are expensive.'),
        ],
        debriefClear: [
          baron("Splendid. I sold your gun-camera reels to the fence's insurers. Business, you understand."),
          baron("In fairness, they paid very well. I'll put a little of it toward your next fee."),
          barnaby('He sold me out and called it a kickback.'),
        ],
        firstClearReward: { tools: ['tune_cube_synergy', 'reroll_mod'] },
      },
      {
        id: 'baron_3',
        index: 3,
        title: 'Everything Tonight',
        requiredRank: 4,
        stageId: 'frontier',
        variant: 'black_market_heist',
        mutatorIds: ['twin_link'],
        heistPreDoubled: true,
        markName: 'Loaded Dice',
        dossierLaunch: [
          baron('The fence moves everything tonight in one heavy run. The flare is already lit, my friend.'),
          baron('No fees this time. I mean it. Mostly.'),
          barnaby("I'll believe it when the crates are in my hold."),
        ],
        debriefClear: [
          baron('His books were in the strongroom. The fence keeps one hound on retainer: a certain Calloway.'),
          baron('And the fence himself is paid by somebody deeper. The coin is Eclipse brass.'),
          baron('Take this page of notes, it came with the lot. Consider it my apology, at cost.'),
          barnaby('Rook works for the fence, and the fence works for Nyx. Time I had a word with Rook.'),
        ],
        firstClearReward: { tools: ['tune_cube_synergy', 'infusion_core'] },
      },
    ],
  },

  rival_calloways_ante: {
    id: 'rival_calloways_ante',
    kind: 'rival',
    factionId: 'post',
    crestId: 'rook',
    title: "Calloway's Ante",
    teaser: 'Rook Calloway, Winghound No. 12, struck off the guild rolls. Odile wants him brought home.',
    revealSummary:
      'Rook was paid in Eclipse brass to keep writs off Nyx\'s refits. He folded and handed over the guild copy of Warrant No. 7.',
    steps: [
      {
        id: 'rival_1',
        index: 1,
        title: 'Faster in a Straight Line',
        requiredRank: 0,
        stageId: 'frontier',
        variant: 'stalker_hunt',
        mutatorIds: ['overdrive_airspace'],
        rookArc: 'stalker',
        markName: 'Sable Lurcher',
        dossierLaunch: [
          odile('Rook Calloway was a Winghound once. No. 12. The guild struck him off twelve years ago.'),
          odile('He has been hunting our couriers in the deep lanes. Bring him to heel, No. 7, but bring him home.'),
          rook('Heard the Post wants a word. Catch me first, Barnaby.'),
        ],
        debriefClear: [
          rook("Not bad. You nearly had me. I'm still faster in a straight line."),
          barnaby('He keeps slipping away before I can finish it. Next time I box him in.'),
          odile('He always ran. Buster used to say Rook would rather lose than stay.'),
        ],
        firstClearReward: { tools: ['remove_locked_mod'] },
      },
      {
        id: 'rival_2',
        index: 2,
        title: 'Double for Your Crates',
        requiredRank: 0,
        stageId: 'frontier',
        variant: 'standard',
        mutatorIds: ['bounty_rival'],
        rookArc: 'raid',
        markName: 'Sable Lurcher',
        dossierLaunch: [
          odile("He'll be at your next strongbox, sure as rain. This time he's been told to empty it."),
          rook("Nothing personal. Somebody's paying double for your crates tonight."),
          barnaby("Double? Then I'm worth something to someone."),
        ],
        debriefClear: [
          rook('Fine. You want to know who pays? The coin is Eclipse brass. Nyx keeps writs off her refits.'),
          rook('Every writ you serve costs her a hull. Every crate I lift costs you a reason to keep flying.'),
          odile("Then he's been working against the Post for her. Finish it, No. 7."),
        ],
        firstClearReward: { tools: ['lock_upgrade_mod'] },
      },
      {
        id: 'rival_3',
        index: 3,
        title: 'The Duel',
        requiredRank: 0,
        stageId: 'frontier',
        variant: 'standard',
        mutatorIds: ['high_altitude'],
        rookArc: 'duel',
        markName: 'Sable Lurcher',
        dossierLaunch: [
          rook('No crates, no fence, no Nyx. One table, two hounds. Ante up.'),
          odile("He's challenged you properly, by the old rules. Win, and he answers to the guild."),
          barnaby("Buster tore up his licence. Let's find out why."),
        ],
        debriefClear: [
          rook('I fold. Here, the guild copy of Warrant No. 7. Buster gave it to me before he struck me off.'),
          rook('Said I would hand it to the right hound one day. Took me twelve years to admit it was you.'),
          odile('That writ was never served. Signed by Buster, carried by nobody. Keep it close, No. 7.'),
          barnaby('So Buster trusted him with it after all. Thanks, Rook.'),
        ],
        firstClearReward: { tools: ['add_socket'] },
      },
    ],
  },

  capstone_warrant_7: {
    id: 'capstone_warrant_7',
    kind: 'capstone',
    factionId: 'post',
    crestId: 'post',
    title: "Buster's Last Writ",
    teaser: 'Warrant No. 7, signed by Buster twelve years ago and never served. Aimed at the bottom of the dark.',
    revealSummary:
      "The writ was never against a ship. It was Buster's licence to cross the bottom of the dark, and he served it himself.",
    rewardForgeNoteId: 'the_seal',
    steps: [
      {
        id: 'capstone_1',
        index: 1,
        title: 'Warrant No. 7',
        requiredRank: 0,
        stageId: CAPSTONE_STAGE_ID,
        variant: 'boss_rush',
        mutatorIds: ['overcharged_munitions'],
        chooseSecondaryMutator: true,
        bossRushKinds: ['boss_nyx_void', 'boss_maw_leviathan'],
        bossEvolutionTiers: { boss_nyx_void: 5 },
        // Authored pairing (§5.4): Charybdis arrives at 85% HP; contracts never carry Taunt Tiers.
        bossHpScales: { boss_maw_leviathan: 0.85 },
        markName: 'Bottom of the Dark',
        dossierLaunch: [
          odile('Warrant No. 7. Signed by Buster twelve years ago, aimed at the bottom of the dark. Never served.'),
          odile('Nyx is guarding the threshold herself. Past her, something much older keeps the trench.'),
          barnaby("Then I'll serve it the way he wrote it."),
        ],
        debriefClear: [
          odile("There was a note folded inside the writ, in his hand. 'Odile, this writ was never against a ship. It is my licence to cross the bottom of the dark, and I have served it myself.'"),
          odile("'If a hound ever brings it back, give them the seal. Tell them the far side is brighter than it looks.'"),
          odile('He went through, Barnaby. Not down. Through. Keep the seal. It was always meant for you.'),
          barnaby("Through the dark and out the other side. I'm coming, Buster."),
        ],
        firstClearReward: { tools: ['infusion_core'] },
      },
    ],
  },
};

export const FACTION_CASE_FILE_IDS: readonly CaseFileId[] = [
  'post_dead_letters',
  'underwriters_act_of_weather',
  'treasury_in_triplicate',
  'baron_off_the_books',
];

export const CASE_FILE_ORDER: readonly CaseFileId[] = [
  ...FACTION_CASE_FILE_IDS,
  'rival_calloways_ante',
  'capstone_warrant_7',
];

/** Every line a case file can show (house-style lint, tests). */
export function getAllCaseFileLines(): CaseLine[] {
  const out: CaseLine[] = [];
  for (const id of CASE_FILE_ORDER) {
    for (const step of CASE_FILES[id].steps) out.push(...step.dossierLaunch, ...step.debriefClear);
  }
  return out;
}

export function isCaseFileId(raw: unknown): raw is CaseFileId {
  return typeof raw === 'string' && (CASE_FILE_ORDER as readonly string[]).includes(raw);
}

export function findCaseStep(stepId: string | undefined | null): { file: CaseFileSpec; step: CaseStepSpec } | null {
  if (!stepId) return null;
  for (const id of CASE_FILE_ORDER) {
    const file = CASE_FILES[id];
    const step = file.steps.find((s) => s.id === stepId);
    if (step) return { file, step };
  }
  return null;
}

// ==================== PROGRESS ====================

function getProgress(board: Pick<WarrantBoardState, 'caseFiles'>, fileId: CaseFileId) {
  return board.caseFiles[fileId] ?? { clearedSteps: [], completed: false };
}

export function isCaseFileComplete(board: Pick<WarrantBoardState, 'caseFiles'>, fileId: CaseFileId): boolean {
  const p = getProgress(board, fileId);
  if (p.completed) return true;
  return CASE_FILES[fileId].steps.every((s) => p.clearedSteps.includes(s.id));
}

export function isCaseStepCleared(board: Pick<WarrantBoardState, 'caseFiles'>, stepId: string): boolean {
  const found = findCaseStep(stepId);
  if (!found) return false;
  return getProgress(board, found.file.id).clearedSteps.includes(stepId) || isCaseFileComplete(board, found.file.id);
}

/** The next uncleared step of a file (`null` once complete). */
export function getNextCaseStep(board: Pick<WarrantBoardState, 'caseFiles'>, fileId: CaseFileId): CaseStepSpec | null {
  if (isCaseFileComplete(board, fileId)) return null;
  const cleared = getProgress(board, fileId).clearedSteps;
  return CASE_FILES[fileId].steps.find((s) => !cleared.includes(s.id)) ?? null;
}

/** Rook's arc opens after Baron step 2 **or** 5 Rook encounters, whichever comes first (§5.3). */
export function isRivalArcUnlocked(board: Pick<WarrantBoardState, 'caseFiles' | 'rival'>): boolean {
  return board.rival.encounters >= ROOK_ARC_ENCOUNTER_TRIGGER || isCaseStepCleared(board, ROOK_ARC_BARON_STEP_ID);
}

/** All four faction files and "Calloway's Ante" are complete (capstone prerequisite, §5.4). */
export function areCapstonePrereqsComplete(board: Pick<WarrantBoardState, 'caseFiles' | 'rival'>): boolean {
  return (
    FACTION_CASE_FILE_IDS.every((id) => isCaseFileComplete(board, id)) &&
    (isCaseFileComplete(board, 'rival_calloways_ante') || board.rival.arcComplete)
  );
}

function rankFromStanding(standing: number): number {
  const thresholds = [0, 20, 50, 90, 140];
  let rank = 1;
  for (let i = 0; i < thresholds.length; i += 1) if (standing >= thresholds[i]) rank = i + 1;
  return rank;
}

// ==================== POSTING ====================

export interface CaseContext {
  clearedStageIds: readonly string[];
  activeBounties: readonly BountyContract[];
  /** `mawProgress.bestClearedDepth` (capstone reachability). */
  mawBestClearedDepth: number;
}

export type CaseStepStatus =
  /** Gate not met yet (rank, previous step, Rook trigger or capstone prerequisites). */
  | 'locked'
  /** A free pending offer on the board. */
  | 'posted'
  /** Accepted: an active contract. */
  | 'active'
  /** Capstone only: prerequisites done, but M-5 not reached yet (pinned and sealed). */
  | 'sealed'
  /** Whole file complete. */
  | 'complete';

export interface CaseFileView {
  file: CaseFileSpec;
  status: CaseStepStatus;
  /** Next step (posted/active/sealed/locked), or `null` once complete. */
  step: CaseStepSpec | null;
  clearedSteps: readonly string[];
  /** Resolved stage for a posted step (`null` when none is free). */
  stageId: string | null;
  /** Short UI reason for a locked step. */
  lockReason?: string;
  /** Active contract for this step, if accepted. */
  activeContract?: BountyContract;
}

/** `dark-N` with the largest N among cleared ids. */
export function getHighestClearedDarkStageIds(cleared: readonly string[]): string[] {
  return cleared
    .map((id) => ({ id, n: /^dark-(\d+)$/.exec(id)?.[1] }))
    .filter((e): e is { id: string; n: string } => Boolean(e.n))
    .sort((a, b) => parseInt(b.n, 10) - parseInt(a.n, 10))
    .map((e) => e.id);
}

/**
 * Resolves a step's stage at post time. `'frontier'` walks down from the highest cleared Endless
 * Dark stage to the first one no other contract sits on (falling back to cleared Act stages);
 * fixed stages try their fallbacks. Returns `null` when nothing is free.
 */
export function resolveCaseStageId(step: CaseStepSpec, ctx: CaseContext): string | null {
  const occupied = new Set(ctx.activeBounties.filter((b) => b.caseStepId !== step.id).map((b) => b.stageId));
  if (step.stageId === 'frontier') {
    const dark = getHighestClearedDarkStageIds(ctx.clearedStageIds);
    const acts = ctx.clearedStageIds.filter((id) => /^act\d+-[1-4]$/.test(id)).reverse();
    for (const id of [...dark, ...acts]) if (!occupied.has(id)) return id;
    return null;
  }
  for (const id of [step.stageId, ...(step.stageFallbacks ?? [])]) if (!occupied.has(id)) return id;
  return null;
}

export function isCapstoneReachable(ctx: Pick<CaseContext, 'mawBestClearedDepth'>): boolean {
  return ctx.mawBestClearedDepth >= CAPSTONE_REACH_BEST_DEPTH;
}

/** One view per file in board order: what the Case Files panel and the posted offers show. */
export function getCaseFileViews(board: WarrantBoardState, ctx: CaseContext): CaseFileView[] {
  return CASE_FILE_ORDER.map((fileId) => {
    const file = CASE_FILES[fileId];
    const cleared = getProgress(board, fileId).clearedSteps;
    const step = getNextCaseStep(board, fileId);
    if (!step) return { file, status: 'complete', step: null, clearedSteps: cleared, stageId: null };
    const active = ctx.activeBounties.find((b) => b.caseStepId === step.id);
    if (active) {
      return { file, status: 'active', step, clearedSteps: cleared, stageId: active.stageId, activeContract: active };
    }
    let lockReason: string | undefined;
    if (file.kind === 'faction') {
      const rank = rankFromStanding(board.standing[file.factionId] ?? 0);
      if (rank < step.requiredRank) lockReason = `Opens at Rank ${step.requiredRank}`;
    } else if (file.kind === 'rival') {
      if (!isRivalArcUnlocked(board)) {
        lockReason = `Opens after "Three Bruisers" (Off the Books) or ${ROOK_ARC_ENCOUNTER_TRIGGER} run-ins with Rook (${Math.min(board.rival.encounters, ROOK_ARC_ENCOUNTER_TRIGGER)}/${ROOK_ARC_ENCOUNTER_TRIGGER})`;
      }
    } else if (!areCapstonePrereqsComplete(board)) {
      lockReason = 'Opens when all four issuer files and "Calloway\'s Ante" are closed';
    } else if (!isCapstoneReachable(ctx)) {
      return { file, status: 'sealed', step, clearedSteps: cleared, stageId: CAPSTONE_STAGE_ID };
    }
    if (lockReason) return { file, status: 'locked', step, clearedSteps: cleared, stageId: null, lockReason };
    return { file, status: 'posted', step, clearedSteps: cleared, stageId: resolveCaseStageId(step, ctx) };
  });
}

/** Factions whose own Case File step is posted or active: excluded from writ offers (§4.1). */
export function getPendingCaseFactionIds(board: WarrantBoardState, ctx: CaseContext): FactionId[] {
  return getCaseFileViews(board, ctx)
    .filter((v) => v.file.kind === 'faction' && (v.status === 'posted' || v.status === 'active'))
    .map((v) => v.file.factionId);
}

// ==================== CONTRACTS ====================

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small deterministic PRNG (stable offers across renders: lineups, marks, choices). */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The capstone's 3 second-mutator candidates (§5.4, a callback to the Heist): the
 * `pickCompatibleSecondaryMutator` rules (no arena geometry, pairs with Overcharged
 * Munitions), Boss Rush eligible, not excluded in the Maw, and never Rook (his arc is closed
 * and a Boss Rush drops no crates for him). Deterministic per step id.
 */
export function getCapstoneSecondaryChoices(step: CaseStepSpec = CASE_FILES.capstone_warrant_7.steps[0]): BountyMutatorId[] {
  const primary = step.mutatorIds[0];
  const eligible = new Set(getEligibleMutatorsForVariant(step.variant));
  const pool = getCompatibleSecondaryMutators(primary).filter(
    (m) => eligible.has(m) && m !== 'bounty_rival' && !isIncompatiblePillarMutator('maw', m)
  );
  const rng = seededRng(hashSeed(`${step.id}:choices`));
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, CAPSTONE_SECONDARY_CHOICES);
}

/**
 * Builds the authored contract for a step on `stageId`. Deterministic (seeded by step id) so a
 * posted offer looks the same on every render; `acceptCaseStep` re-ids it on accept.
 */
export function buildCaseStepContract(
  file: CaseFileSpec,
  step: CaseStepSpec,
  stageId: string,
  options: { secondaryMutatorId?: BountyMutatorId; now?: number } = {}
): BountyContract | null {
  const rng = seededRng(hashSeed(step.id));
  const base = createBountyContract([stageId], [], {
    forcedStageId: stageId,
    forcedVariant: step.variant,
    forcedMutatorId: step.mutatorIds[0],
    factionId: file.factionId,
    advertisedTools: [...step.firstClearReward.tools],
    source: 'warrant_drop',
    allowReplaceWhenForced: true,
    maxActiveBounties: 99,
    rng,
  });
  if (!base) return null;
  const contract: BountyContract = {
    ...base,
    id: `case_${step.id}`,
    createdAt: options.now ?? 0,
    markName: step.markName,
    caseStepId: step.id,
    offerLine: step.dossierLaunch[0]?.text,
  };
  if (step.companionBossKind) contract.companionBossKind = step.companionBossKind;
  if (step.bossRushKinds) contract.bossRushKinds = [...step.bossRushKinds];
  if (step.finaleBossKind) contract.finaleBossKind = step.finaleBossKind;
  if (step.bossEvolutionTiers) contract.bossEvolutionTiers = { ...step.bossEvolutionTiers };
  if (step.bossHpScales) contract.bossHpScales = { ...step.bossHpScales };
  if (step.heistPreDoubled) contract.heistPreDoubled = true;
  if (step.rookArc) contract.rookArc = step.rookArc;
  const secondary = step.mutatorIds[1] ?? options.secondaryMutatorId;
  if (secondary) contract.forcedSecondaryMutatorId = secondary;
  return contract;
}

/** Offer card for a posted step (stable id `case_<stepId>`). */
export function buildPostedCaseOffer(view: CaseFileView): BountyContract | null {
  if (view.status !== 'posted' || !view.step || !view.stageId) return null;
  return buildCaseStepContract(view.file, view.step, view.stageId);
}

export type CaseAcceptResult =
  | { ok: true; contract: BountyContract }
  | {
      ok: false;
      reason: 'board_full' | 'not_posted' | 'no_stage' | 'choose_secondary' | 'invalid_secondary';
      message: string;
    };

/**
 * Accepts a posted Case File step (free, no writ). It still takes an active slot (§5.1). The
 * capstone needs `secondaryMutatorId`, one of `getCapstoneSecondaryChoices()`.
 */
export function acceptCaseStep(
  board: WarrantBoardState,
  ctx: CaseContext,
  params: { stepId: string; maxActiveBounties: number; secondaryMutatorId?: BountyMutatorId; now?: number }
): CaseAcceptResult {
  if (ctx.activeBounties.length >= params.maxActiveBounties) {
    return { ok: false, reason: 'board_full', message: 'Board full: serve or burn a warrant first.' };
  }
  const found = findCaseStep(params.stepId);
  const view = found ? getCaseFileViews(board, ctx).find((v) => v.file.id === found.file.id) : undefined;
  if (!found || !view || view.status !== 'posted' || view.step?.id !== params.stepId) {
    return { ok: false, reason: 'not_posted', message: 'That case file step is not on the board.' };
  }
  if (!view.stageId) {
    return { ok: false, reason: 'no_stage', message: 'No free stage for this step. Serve or burn a warrant first.' };
  }
  let secondary: BountyMutatorId | undefined;
  if (found.step.chooseSecondaryMutator) {
    if (!params.secondaryMutatorId) {
      return { ok: false, reason: 'choose_secondary', message: 'Choose the second condition first.' };
    }
    if (!getCapstoneSecondaryChoices(found.step).includes(params.secondaryMutatorId)) {
      return { ok: false, reason: 'invalid_secondary', message: 'That condition is not on offer.' };
    }
    secondary = params.secondaryMutatorId;
  }
  const now = params.now ?? Date.now();
  const contract = buildCaseStepContract(found.file, found.step, view.stageId, { secondaryMutatorId: secondary, now });
  if (!contract) return { ok: false, reason: 'no_stage', message: 'No free stage for this step.' };
  return { ok: true, contract: { ...contract, id: nextBountyUid(), createdAt: now } };
}

export interface CaseClearOutcome {
  board: WarrantBoardState;
  file: CaseFileSpec;
  step: CaseStepSpec;
  /** True when the step had already been cleared (no rewards, board unchanged). */
  alreadyCleared: boolean;
  fileCompleted: boolean;
  /** Forge Note recovered by this clear (file's last step only). */
  forgeNoteId?: ForgeNoteId;
}

/**
 * Records a cleared authored step. Completing Rook's file switches him to post-arc lines and
 * starts the Rook's Tips cadence fresh; completing the capstone sets `capstoneComplete`.
 * Idempotent: a step is rewarded once.
 */
export function applyCaseStepClear(board: WarrantBoardState, stepId: string): CaseClearOutcome | null {
  const found = findCaseStep(stepId);
  if (!found) return null;
  const { file, step } = found;
  const prev = getProgress(board, file.id);
  if (prev.clearedSteps.includes(stepId) || prev.completed) {
    return { board, file, step, alreadyCleared: true, fileCompleted: prev.completed };
  }
  const clearedSteps = [...prev.clearedSteps, stepId];
  const completed = file.steps.every((s) => clearedSteps.includes(s.id));
  const next: WarrantBoardState = {
    ...board,
    caseFiles: { ...board.caseFiles, [file.id]: { clearedSteps, completed } },
  };
  if (completed && file.kind === 'rival') {
    next.rival = { ...board.rival, arcComplete: true, writsSinceTip: 0 };
  }
  if (completed && file.kind === 'capstone') next.capstoneComplete = true;
  return {
    board: next,
    file,
    step,
    alreadyCleared: false,
    fileCompleted: completed,
    forgeNoteId: completed ? file.rewardForgeNoteId : undefined,
  };
}

/** First-clear Scrip for a step, scaled like other Scrip payouts. */
export function getCaseStepScripReward(step: CaseStepSpec, frontierLevel: number): number {
  const base = step.firstClearReward.scrip ?? CASE_SCRIP_BASE[step.index];
  return roundScrip(base * getCurrencyLevelScale(frontierLevel));
}

// ==================== DEV ====================

const RANK_STANDING = [0, 0, 20, 50, 90, 140];

/**
 * Dev: makes `fileId` step `stepIndex` posted. Clears the earlier steps of that file, lifts the
 * issuer to the step's rank, opens Rook's arc for his file and closes every prerequisite file
 * for the capstone. Never touches other progress.
 */
export function devJumpToCaseStep(board: WarrantBoardState, fileId: CaseFileId, stepIndex: number): WarrantBoardState {
  const file = CASE_FILES[fileId];
  const idx = Math.max(0, Math.min(file.steps.length - 1, Math.floor(stepIndex) - 1));
  const step = file.steps[idx];
  const caseFiles = { ...board.caseFiles };
  caseFiles[fileId] = { clearedSteps: file.steps.slice(0, idx).map((s) => s.id), completed: false };
  const next: WarrantBoardState = { ...board, caseFiles, everHeld: true, standing: { ...board.standing } };
  if (file.kind === 'faction') {
    next.standing[file.factionId] = Math.max(next.standing[file.factionId] ?? 0, RANK_STANDING[step.requiredRank] ?? 0);
  } else if (file.kind === 'rival') {
    next.rival = { ...board.rival, encounters: Math.max(board.rival.encounters, ROOK_ARC_ENCOUNTER_TRIGGER), arcComplete: false };
  } else {
    return devCompleteAllCaseFiles({ ...next, capstoneComplete: false }, { includeCapstone: false });
  }
  return next;
}

/** Dev: closes the four issuer files and Rook's arc (optionally the capstone too). */
export function devCompleteAllCaseFiles(
  board: WarrantBoardState,
  options: { includeCapstone?: boolean } = {}
): WarrantBoardState {
  const caseFiles = { ...board.caseFiles };
  const ids: CaseFileId[] = [...FACTION_CASE_FILE_IDS, 'rival_calloways_ante'];
  if (options.includeCapstone) ids.push('capstone_warrant_7');
  for (const id of ids) {
    caseFiles[id] = { clearedSteps: CASE_FILES[id].steps.map((s) => s.id), completed: true };
  }
  if (!options.includeCapstone) delete caseFiles.capstone_warrant_7;
  return {
    ...board,
    caseFiles,
    everHeld: true,
    rival: { ...board.rival, arcComplete: true, writsSinceTip: 0 },
    capstoneComplete: Boolean(options.includeCapstone),
  };
}
