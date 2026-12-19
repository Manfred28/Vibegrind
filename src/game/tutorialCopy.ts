/**
 * Centralized player-facing copy for all onboarding briefings, Hangar lessons,
 * first-seen tab spotlights, and tutorial callouts.
 *
 * Keeping every string in one module lets `tutorialCopy.test.ts` enforce
 * strict word-count budgets and guard against stale terminology (such as
 * the retired "Craft Forge" label).
 */

export interface SpotlightCopyEntry {
  stepLabel: string;
  title: string;
  body: string;
  ctaLabel: string;
  /** Maximum word count allowed for `body` (verified by unit tests). */
  maxBodyWords: number;
}

export const STAGE_ONE_COMBAT_COPY = {
  hudTitle: 'Stage 1-1 · First Flight',
  hudBody:
    'Move with WASD or mouse. Scoop the glowing On Hit crate to wire Arc Spark onto every hit.',
  hudMaxWords: 22,
  onHitAutoEquipRadio:
    'Wired On Hit straight into your barrel! Every Rivet Bolt fires Arc Spark on impact now.',
  onHitRadioMaxWords: 22,
  debriefHangarHint: 'Visit the Hangar to slot your new Flak Canister.',
  debriefHintMaxWords: 14,
} as const;

export const FIRST_HANGAR_LESSON_COPY = {
  card1: {
    stepLabel: 'First Hangar · 1 of 2',
    title: 'Read Your Barrel',
    body: 'This is your gun, in plain words. Every hit now fires Arc Spark.',
    ctaLabel: 'Next',
    maxBodyWords: 20,
  },
  card2: {
    stepLabel: 'First Hangar · 2 of 2',
    title: 'Slot a New Module',
    body: 'Put a new module in an open slot.',
    suggestionPrefix: 'Try slotting ',
    suggestionSuffix: ' from your cargo crates below.',
    hintBody:
      'Pick the highlighted crate below, then click the glowing barrel socket.',
    wrongActionNote: 'Click a cargo module first, then an open barrel slot.',
    ctaLabel: 'Skip',
    maxBodyWords: 14,
    maxSuggestionWords: 12,
    maxHintWords: 16,
  },
  done: {
    stepLabel: 'First Hangar · Done',
    title: 'Barrel Updated',
    body: 'Your barrel updates live. Swap modules anytime to reshape how your plane fires.',
    ctaLabel: 'Fly On',
    maxBodyWords: 18,
  },
} as const;

export const DEFENSE_STAGE_COPY = {
  hudLabel: 'Defense Cube',
  pickupRadio: 'Shield cube grabbed. Fit it in the Hangar after this wave.',
  pickupHudLine: 'Shield cube grabbed. Fit it in the Hangar after this wave.',
  maxLineWords: 14,
} as const;

export type FirstSeenSpotlightId =
  | 'hangar_defense_tab'
  | 'hangar_cargo_filters'
  | 'hangar_forge_tab';

export const FIRST_SEEN_SPOTLIGHT_COPY: Record<
  FirstSeenSpotlightId,
  SpotlightCopyEntry
> = {
  hangar_defense_tab: {
    stepLabel: 'New Tab · Defense',
    title: 'Defense Bay Unlocked',
    body: 'Bolt Power Cubes into your airframe grid for shields, hull, and adjacency bonuses.',
    ctaLabel: 'Got it',
    maxBodyWords: 25,
  },
  hangar_cargo_filters: {
    stepLabel: 'New Tabs · Cargo',
    title: 'Filter Your Cargo',
    body: 'Switch between Shots, Modifiers, Triggers, and Multicast tabs to sort your spare modules.',
    ctaLabel: 'Got it',
    maxBodyWords: 25,
  },
  hangar_forge_tab: {
    stepLabel: 'New Tab · Forge',
    title: 'Forge Bench Unlocked',
    body: 'Spend Forge Tools to upgrade gear, add sockets, or rivet favorite modules into your chassis.',
    ctaLabel: 'Got it',
    maxBodyWords: 25,
  },
};

export const ARMOR_TUTORIAL_COPY = {
  title: 'Armored Hostile',
  /** Segments rendered with <Term id="armor_shell"> and <Term id="armor_broken">. */
  prefix: 'Crack ',
  termShell: 'Armor Shell',
  middle: ' first to trigger ',
  termBroken: 'Armor Broken',
  suffix: ' for bonus damage.',
  /** Plain-text concatenation used by word-limit tests and accessibility. */
  fullText: 'Crack Armor Shell first to trigger Armor Broken for bonus damage.',
  maxBannerWords: 14,
  brokenFollowUp: 'Armor Broken! Burst now!',
  brokenFollowUpSuffix: ' — burst while stunned!',
  maxFollowUpWords: 6,
  radioLine:
    'Silver Armor Shell on that bogey — crack it to trigger Armor Broken!',
  maxRadioWords: 16,
} as const;

export const VOID_DECAY_TUTORIAL_COPY = {
  stepLabel: 'Endless Dark · Calibration',
  title: 'Void-Decay Active',
  /** Single-sentence rule; the lag percentage table lives in the Void-Decay <Term> tooltip. */
  body: 'Modules far below your level weaken over time.',
  termLabel: 'Void-Decay',
  ctaLabel: 'Got it',
  maxBodyWords: 12,
} as const;

export const FORGE_TUTORIAL_COPY = {
  step1: {
    stepLabel: 'Forge · Step 1 of 2',
    title: 'Open the Forge',
    body: 'You earned a Forge Tool. Open the Forge tab to upgrade gear or check Forge Notes.',
    ctaLabel: 'Open Forge',
    maxBodyWords: 22,
  },
  step2: {
    stepLabel: 'Forge · Step 2 of 2',
    title: 'Pick a Tool & Target',
    body: 'Pick a Forge Tool, choose a target on the bench, then press Forge. Open Forge Notes for recipes.',
    ctaLabel: 'Got it',
    maxBodyWords: 22,
  },
} as const;

export const BOUNTY_SPOTLIGHT_COPY = {
  warrantBoardWrit: {
    stepLabel: 'Endless Dark · Sealed Writ',
    title: 'A Writ Waits on Your Board',
    body: 'Open the Warrant Board to unseal your writ and choose 1 of 3 Forge Tool contracts.',
    detailNote:
      'Locked loadout, 1 attempt. Clear the run to keep strongbox loot and earn Standing.',
    ctaLabel: 'Open Board',
    maxBodyWords: 22,
    maxDetailWords: 18,
  },
  activeChartBounty: {
    stepLabel: 'Endless Dark · Active Bounty',
    title: 'Bounty Contract Ready',
    body: 'Your accepted contract is pinned here. Click this ribbon anytime to jump straight to its stage.',
    detailNote:
      'Locked loadout, 1 attempt. Clear the run to keep strongbox loot and advertised Forge Tools.',
    ctaLabel: 'Locate Bounty',
    maxBodyWords: 22,
    maxDetailWords: 18,
  },
  bazaarFreeWrit: {
    stepLabel: 'Endless Dark · Sealed Writ',
    title: 'First Sealed Writ Free',
    body: 'Claim this free Sealed Writ, then unseal it on the Warrant Board for a Forge Tool contract.',
    detailNote:
      'Locked loadout, 1 attempt. Clear the run to keep strongbox loot.',
    ctaLabel: 'Got It',
    maxBodyWords: 22,
    maxDetailWords: 16,
  },
  bazaarPaidWrit: {
    stepLabel: 'Endless Dark · Sealed Writ',
    title: 'Sealed Writs',
    body: 'Buy a Sealed Writ to unseal on the Warrant Board and choose 1 of 3 Forge Tool contracts.',
    detailNote:
      'Locked loadout, 1 attempt. Clear the run to keep strongbox loot.',
    ctaLabel: 'Got It',
    maxBodyWords: 22,
    maxDetailWords: 16,
  },
} as const;

export const BULLET_VISIBILITY_COPY = {
  title: 'Bullet Visibility',
  body: 'Your shots are dense. Lower Player Shot Opacity in Settings to keep enemy fire clear.',
  maxBodyWords: 18,
} as const;

/** Counts whitespace-delimited words in a player-facing copy string. */
export function countCopyWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
