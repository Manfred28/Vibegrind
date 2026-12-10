import type { EnemyKind } from './engineState';
import type { Rarity } from './types';

export type RadioSpeakerId =
  | 'barnaby'
  | 'baron_whiskers'
  | 'arachne'
  | 'ignis'
  | 'purrdition'
  | 'nyx_void'
  | 'charybdis'
  | 'solarius'
  | 'vault_king'
  | 'gilded_baron';

export type RadioPriority = 'story' | 'event' | 'drop';

export interface RadioSpeakerProfile {
  id: RadioSpeakerId;
  name: string;
  role: string;
  portraitUrl: string;
  initials: string;
  /** Hairline frame border color hex */
  borderHex: string;
  /** Display name highlight color hex */
  nameHex: string;
  /** Subtle WebAudio radio chirp frequency profile */
  chirpPitchHz: number;
  chirpVoice: 'hero' | 'boss' | 'merchant';
}

export interface RadioLine {
  speaker: RadioSpeakerId;
  text: string;
  /** Optional override for reading time in seconds */
  durationSec?: number;
}

export interface RadioTransmission {
  id: string;
  priority: RadioPriority;
  lines: RadioLine[];
}

export type BazaarSpeechEvent =
  | 'open'
  | 'buy'
  | 'buy_special'
  | 'restock'
  | 'salvage'
  | 'broke';

export type ExceptionalDropReason = 'chase' | 'ace' | 'weapon';

export const RADIO_SPEAKERS: Record<RadioSpeakerId, RadioSpeakerProfile> = {
  barnaby: {
    id: 'barnaby',
    name: 'Barnaby',
    role: 'Winghound Ace',
    portraitUrl: './src/assets/images/barnaby_pilot_portrait_1795805155837.jpg',
    initials: 'BW',
    borderHex: '#D4A048',
    nameHex: '#F5B041',
    chirpPitchHz: 620,
    chirpVoice: 'hero',
  },
  baron_whiskers: {
    id: 'baron_whiskers',
    name: 'Baron von Whiskers',
    role: 'Brass Dreadnought',
    portraitUrl: './src/assets/images/portrait_baron_whiskers_1796305430270.jpg',
    initials: 'VW',
    borderHex: '#F43F5E',
    nameHex: '#FDA4AF',
    chirpPitchHz: 390,
    chirpVoice: 'boss',
  },
  arachne: {
    id: 'arachne',
    name: 'Arachne von Silk',
    role: 'Crystal Matriarch',
    portraitUrl: './src/assets/images/portrait_arachne_silk_1796305431548.jpg',
    initials: 'AS',
    borderHex: '#C084FC',
    nameHex: '#E9D5FF',
    chirpPitchHz: 470,
    chirpVoice: 'boss',
  },
  ignis: {
    id: 'ignis',
    name: 'Ignis von Vulcan',
    role: 'Magma Juggernaut',
    portraitUrl: './src/assets/images/portrait_ignis_vulcan_1796305432930.jpg',
    initials: 'IV',
    borderHex: '#FB923C',
    nameHex: '#FDBA74',
    chirpPitchHz: 310,
    chirpVoice: 'boss',
  },
  purrdition: {
    id: 'purrdition',
    name: 'Lord Purr-dition',
    role: 'The Crimson Sovereign',
    portraitUrl: './src/assets/images/portrait_lord_purrdition_1796305435222.jpg',
    initials: 'LP',
    borderHex: '#EF4444',
    nameHex: '#FCA5A5',
    chirpPitchHz: 350,
    chirpVoice: 'boss',
  },
  nyx_void: {
    id: 'nyx_void',
    name: 'Arch-Baroness Nyx',
    role: 'Mistress of the Endless Dark',
    portraitUrl: './src/assets/images/portrait_nyx_void_1796389383079.jpg',
    initials: 'AN',
    borderHex: '#C084FC',
    nameHex: '#E9D5FF',
    chirpPitchHz: 430,
    chirpVoice: 'boss',
  },
  charybdis: {
    id: 'charybdis',
    name: 'Leviathan-Cat Charybdis',
    role: 'Sovereign of The Final Maw',
    portraitUrl: './src/assets/images/boss_maw_leviathan_1796812372672.jpg',
    initials: 'LC',
    borderHex: '#2DD4BF',
    nameHex: '#5EEAD4',
    chirpPitchHz: 260,
    chirpVoice: 'boss',
  },
  solarius: {
    id: 'solarius',
    name: 'Arch-Seraph Solarius',
    role: 'Cantor of The Eternal Light',
    portraitUrl: './src/assets/images/boss_solarius_light_1796898492026.jpg',
    initials: 'AS',
    borderHex: '#F5B041',
    nameHex: '#FEF08A',
    chirpPitchHz: 520,
    chirpVoice: 'boss',
  },
  vault_king: {
    id: 'vault_king',
    name: 'Grand Sovereign Bullion',
    role: 'Pinnacle Vault Dreadnought',
    portraitUrl: './src/assets/images/portrait_vault_king_1796478953312.jpg',
    initials: 'SB',
    borderHex: '#FBBF24',
    nameHex: '#FDE047',
    chirpPitchHz: 340,
    chirpVoice: 'boss',
  },
  gilded_baron: {
    id: 'gilded_baron',
    name: 'The Gilded Baron',
    role: 'Sky-Smuggler Bazaar',
    portraitUrl: './src/assets/images/portrait_gilded_baron_1796305436329.jpg',
    initials: 'GB',
    borderHex: '#F5B041',
    nameHex: '#FDE047',
    chirpPitchHz: 760,
    chirpVoice: 'merchant',
  },
};

export type ActBossKind =
  | 'boss_zeppelin'
  | 'boss_arachne'
  | 'boss_ignis'
  | 'boss_purrdition'
  | 'boss_nyx_void'
  | 'boss_maw_leviathan'
  | 'boss_solarius_light'
  | 'boss_vault_king';

const BOSS_KIND_TO_SPEAKER: Record<ActBossKind, RadioSpeakerId> = {
  boss_zeppelin: 'baron_whiskers',
  boss_arachne: 'arachne',
  boss_ignis: 'ignis',
  boss_purrdition: 'purrdition',
  boss_nyx_void: 'nyx_void',
  boss_maw_leviathan: 'charybdis',
  boss_solarius_light: 'solarius',
  boss_vault_king: 'vault_king',
};

export function isActBossKind(kind: EnemyKind): kind is ActBossKind {
  return (
    kind === 'boss_zeppelin' ||
    kind === 'boss_arachne' ||
    kind === 'boss_ignis' ||
    kind === 'boss_purrdition' ||
    kind === 'boss_nyx_void' ||
    kind === 'boss_maw_leviathan' ||
    kind === 'boss_solarius_light' ||
    kind === 'boss_vault_king'
  );
}

/** Generous reading duration scaled by length (~4.4s to ~6.8s per line). */
export function computeRadioLineDurationSec(line: RadioLine): number {
  if (typeof line.durationSec === 'number' && line.durationSec > 0) {
    return line.durationSec;
  }
  return Math.max(4.4, Math.min(6.8, 3.2 + line.text.length * 0.038));
}

function pickRandom<T>(items: ReadonlyArray<T>, exclude?: T): T {
  if (items.length <= 1) return items[0];
  const pool = exclude !== undefined ? items.filter((i) => i !== exclude) : items;
  const source = pool.length > 0 ? pool : items;
  return source[Math.floor(Math.random() * source.length)];
}

// ==================== ACT BEGINNING STORY & REPEAT QUIPS ====================

interface ActChatterScript {
  storyId: string;
  firstVisit: RadioLine[];
  repeatQuips: RadioLine[];
}

const ACT_INTRO_SCRIPTS: Record<number, ActChatterScript> = {
  1: {
    storyId: 'act1_intro',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Sure is a cat-eat-dog world up here. Good thing Uncle Buster's brass compass knows a shortcut home!",
      },
      {
        speaker: 'barnaby',
        text: "Funny though—the needle's pointing straight down. Eh, probably magnetic clouds. Tally-ho!",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Back in Twilight Airspace. Still a cat-eat-dog world, still zero road signs.',
      },
      {
        speaker: 'barnaby',
        text: 'Quick detour upstairs to rustle up spare brass. My kennel can wait five minutes!',
      },
      {
        speaker: 'barnaby',
        text: 'Checking the compass... yep, still spinning like a ceiling fan. Up we go!',
      },
    ],
  },
  2: {
    storyId: 'act2_intro',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Alright, I'm ninety percent sure my porch didn't have glowing purple stalactites yesterday.",
      },
      {
        speaker: 'barnaby',
        text: 'Compass insists we keep diving deeper, though. Never argue with vintage brass!',
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Back into the spider caves. Note to self: keep the silk scarf out of the webs.',
      },
      {
        speaker: 'barnaby',
        text: "Nothing says 'pleasant shortcut home' quite like eight-legged cavern cats.",
      },
      {
        speaker: 'barnaby',
        text: 'Glowing crystals, ambush tunnels... yep, definitely still not Elm Street.',
      },
    ],
  },
  3: {
    storyId: 'act3_intro',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Quick logbook update: my scarf is lightly toasted and the compass says 'turn left at the magma lake.'",
      },
      {
        speaker: 'barnaby',
        text: 'Probably just the scenic route. Definitely NOT lost. Nope. Not even a little.',
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: "Back in the volcano! Great weather for drying a wet dog's fur, at least.",
      },
      {
        speaker: 'barnaby',
        text: "Thermometer says 'crispy.' Compass says 'keep going.' Let's grab some molten loot.",
      },
      {
        speaker: 'barnaby',
        text: "If I ever make it home, I'm trading Uncle Buster's compass for a paper map.",
      },
    ],
  },
  4: {
    storyId: 'act4_intro',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Okay, I'm officially calling this an 'aggressive detour.' Literal cat underworld was NOT on the brochure.",
      },
      {
        speaker: 'barnaby',
        text: "Compass is rattling my teeth out, though—whatever's pulling it has to be right ahead!",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: "Back in the Ashen Sanctum. Home is upstairs, yet somehow I'm farming hellfire cats.",
      },
      {
        speaker: 'barnaby',
        text: 'Brimstone, gothic arches, furious warlocks... still beats bath day.',
      },
      {
        speaker: 'barnaby',
        text: 'Compass is buzzing like an angry hornet again. Time to ruffle some royal fur.',
      },
    ],
  },
};

export function getActIntroChatter(
  actNumber: number,
  seenChatterIds: ReadonlyArray<string>
): { transmission: RadioTransmission; markSeenId?: string } | null {
  const normalizedAct = actNumber <= 4 ? actNumber : ((actNumber - 1) % 4) + 1;
  const script = ACT_INTRO_SCRIPTS[normalizedAct];
  if (!script) return null;

  const isFirstVisit = actNumber <= 4 && !seenChatterIds.includes(script.storyId);
  if (isFirstVisit) {
    return {
      transmission: {
        id: `${script.storyId}_first`,
        priority: 'story',
        lines: script.firstVisit,
      },
      markSeenId: script.storyId,
    };
  }

  return {
    transmission: {
      id: `${script.storyId}_repeat_${Date.now()}`,
      priority: 'event',
      lines: [pickRandom(script.repeatQuips)],
    },
  };
}

const ENDLESS_DARK_STRATUM_SCRIPTS: Record<number, ActChatterScript> = {
  1: {
    storyId: 'endless_dark_stratum_1',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Wait a second—the floor under Lord Purr-dition's sanctum just opened into... outer space?!",
      },
      {
        speaker: 'barnaby',
        text: "Stars below, brass astrolabes floating everywhere, and zero oxygen warning. Good thing goggles seal tight!",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Back into the Endless Dark. Still no road signs, still plenty of shiny celestial scrap.',
      },
      {
        speaker: 'barnaby',
        text: "Eclipse Horizon! Keep an eye on those blinking Sphynx cats—they don't use turn signals.",
      },
    ],
  },
  2: {
    storyId: 'endless_dark_stratum_2',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Depth 11 and the compass is humming like a kettle. Feels like the void's pulling familiar airframes straight down with us...",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: "Twilight Echoes! Keep your goggles peeled—strange squadrons drift through these lanes.",
      },
    ],
  },
  3: {
    storyId: 'endless_dark_stratum_3',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Now the volcano cats are drifting through the dark too! Who's running the thermostat down here?",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Smoldering Abyss—half starlight, half volcanic shrapnel. Keep those wings banking!',
      },
    ],
  },
  4: {
    storyId: 'endless_dark_stratum_4',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Sanctum gargoyles with turbo chain-hooks in deep space?! Alright, now they're just showing off!",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: "Sanctum Ruin—watch for fast chain-hooks and twin Void Wells!",
      },
    ],
  },
  5: {
    storyId: 'endless_dark_stratum_5',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Hold everything—those stars weren't stars! We flew straight into the jaws of a cosmic angler-catfish!",
      },
      {
        speaker: 'barnaby',
        text: "Event Horizon... every cat empire we ever tangled with is down here in Tier-2 trim. Let's fly!",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: "Deepest Event Horizon! High-grade loot ahead—just don't let Nyx's astrolabe clip our tail!",
      },
    ],
  },
};

const DEPTH_15_T2_DEBUT_SCRIPT: { storyId: string; lines: RadioLine[] } = {
  storyId: 'endless_dark_nothing_makes_sense',
  lines: [
    {
      speaker: 'barnaby',
      text: "Wait a minute—are those Sky Armada tabbies flying wing-to-wing with spider-cats in OUTER SPACE?!",
    },
    {
      speaker: 'barnaby',
      text: "Under a volcano?! With brass upgrades?! Alright, official logbook entry: NOTHING makes sense anymore!",
    },
  ],
};

export function getEndlessDarkIntroChatter(
  depth: number,
  stratumIndex: number,
  seenChatterIds: ReadonlyArray<string>
): { transmission: RadioTransmission; markSeenId?: string } | null {
  // Scripted Depth 15 reveal when Tier-2 Act 1–4 guest packs first appear in the Void
  if (depth === 15 && !seenChatterIds.includes(DEPTH_15_T2_DEBUT_SCRIPT.storyId)) {
    return {
      transmission: {
        id: `${DEPTH_15_T2_DEBUT_SCRIPT.storyId}_first`,
        priority: 'story',
        lines: DEPTH_15_T2_DEBUT_SCRIPT.lines,
      },
      markSeenId: DEPTH_15_T2_DEBUT_SCRIPT.storyId,
    };
  }

  const script = ENDLESS_DARK_STRATUM_SCRIPTS[stratumIndex] ?? ENDLESS_DARK_STRATUM_SCRIPTS[1];
  const isStratumEntry = depth === 1 || (depth - 1) % 10 === 0;
  const isFirstVisit = !seenChatterIds.includes(script.storyId);
  if (isFirstVisit) {
    return {
      transmission: {
        id: `${script.storyId}_first`,
        priority: 'story',
        lines: script.firstVisit,
      },
      markSeenId: script.storyId,
    };
  }
  if (!isStratumEntry) return null;
  return {
    transmission: {
      id: `${script.storyId}_repeat_${Date.now()}`,
      priority: 'event',
      lines: [pickRandom(script.repeatQuips)],
    },
  };
}

// ==================== ACT BOSS CHATTER (NO MINIBOSSES) ====================

interface BossChatterScript {
  introStoryId: string;
  defeatStoryId: string;
  firstIntro: RadioLine[];
  repeatIntros: RadioLine[];
  phase2: RadioLine[];
  phase3: RadioLine[];
  firstDefeat: RadioLine[];
  repeatDefeats: RadioLine[];
}

const BOSS_SCRIPTS: Record<ActBossKind, BossChatterScript> = {
  boss_zeppelin: {
    introStoryId: 'boss_baron_intro',
    defeatStoryId: 'boss_baron_defeat',
    firstIntro: [
      {
        speaker: 'baron_whiskers',
        text: 'Halt, mangy terrier! This twilight airspace belongs to the Imperial Whisker Fleet!',
      },
      {
        speaker: 'barnaby',
        text: "Evening, Baron! Mind scooting that zeppelin? My compass says Elm Street's under your tailpipe.",
      },
    ],
    repeatIntros: [
      {
        speaker: 'baron_whiskers',
        text: 'Back again, hound? I just polished my monocle—kindly do not smudge it!',
      },
      {
        speaker: 'baron_whiskers',
        text: 'Another terrier trespasser? Sound the brass horns and starch my scarf!',
      },
    ],
    phase2: [
      {
        speaker: 'baron_whiskers',
        text: "Impudent mutt! Full throttle on the brass turbines—let's see you dodge imperial steel!",
      },
    ],
    phase3: [
      {
        speaker: 'baron_whiskers',
        text: 'My Pickelhaube! You scratched the spike! All batteries, fire EVERYTHING!',
      },
    ],
    firstDefeat: [
      {
        speaker: 'baron_whiskers',
        text: 'Curse you, flying terrier! My dirigible... my magnificent mustache...!',
      },
      {
        speaker: 'barnaby',
        text: "Phew! Compass needle just plunged straight down that cavern shaft. Shortcut's getting weirder!",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'One deflated dirigible, zero directions home. At least he drops decent scrap!',
      },
      {
        speaker: 'baron_whiskers',
        text: 'Not the hull again! Do you have any idea what brass polish costs?!',
      },
    ],
  },
  boss_arachne: {
    introStoryId: 'boss_arachne_intro',
    defeatStoryId: 'boss_arachne_defeat',
    firstIntro: [
      {
        speaker: 'arachne',
        text: 'Well, well—a plump little terrier tangled in my parlor. Did you bring yourself for tea?',
      },
      {
        speaker: 'barnaby',
        text: "No thanks, ma'am! Just passing through—do these caves pop out near the biscuit bakery?",
      },
    ],
    repeatIntros: [
      {
        speaker: 'arachne',
        text: 'Returning to my web so soon, little hound? You do have a flair for bad decisions.',
      },
      {
        speaker: 'arachne',
        text: 'Oh good, my favorite flying chew-toy drifted right back into the chandelier.',
      },
    ],
    phase2: [
      {
        speaker: 'arachne',
        text: "Such rude wing-work! Let's weave these tunnels a little tighter, shall we?",
      },
    ],
    phase3: [
      {
        speaker: 'arachne',
        text: 'Tearing my best silk?! Fine—no tea, just fangs!',
      },
    ],
    firstDefeat: [
      {
        speaker: 'arachne',
        text: "Dreadful manners! Next time knock before wrecking a lady's cavern!",
      },
      {
        speaker: 'barnaby',
        text: "Good news: cleared the cobwebs! Odd news: it's getting awfully toasty down below...",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'All untangled! Best scoop the spoils before she spins an invoice for damages.',
      },
      {
        speaker: 'arachne',
        text: 'Ugh, terrier fur in my crystal fixtures—again!',
      },
    ],
  },
  boss_ignis: {
    introStoryId: 'boss_ignis_intro',
    defeatStoryId: 'boss_ignis_defeat',
    firstIntro: [
      {
        speaker: 'ignis',
        text: "WHO DARES BUZZ MY FORGE?! A DOG IN A BIPLANE?! HA! YOU'LL MAKE FINE KINDLING!",
      },
      {
        speaker: 'barnaby',
        text: "Easy on the shouting, big guy—you're fogging my goggles! Where's the exit ramp?",
      },
    ],
    repeatIntros: [
      {
        speaker: 'ignis',
        text: 'BACK FOR A SECOND SEARING, TERRIER?! STOKE THE BOILERS!',
      },
      {
        speaker: 'ignis',
        text: "THE LITTLE DOG RETURNS TO THE FURNACE! LET'S TEST THAT BRASS HULL!",
      },
    ],
    phase2: [
      {
        speaker: 'ignis',
        text: 'HA! TOUGH LITTLE SCRAPPER! CRANK THE HEARTH TO OVERPRESSURE!',
      },
    ],
    phase3: [
      {
        speaker: 'ignis',
        text: 'ENOUGH! MELT THE AIRFRAME! SINGE THE WHISKERS! MAXIMUM MAGMA!',
      },
    ],
    firstDefeat: [
      {
        speaker: 'ignis',
        text: 'MY FURNACE... COOLED BY A TERRIER?! BAH—THE SOVEREIGN BELOW WILL ROAST YOU PROPER!',
      },
      {
        speaker: 'barnaby',
        text: "Wait—there's a basement UNDER the volcano?! ...Compass says yes. Wonderful.",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: "Boiler's out! Nice enough furnace once you poke a few ventilation holes in it.",
      },
      {
        speaker: 'ignis',
        text: 'GRRR... FINE! TAKE THE FORGE SCRAP AND GET OUT OF MY CHIMNEY!',
      },
    ],
  },
  boss_purrdition: {
    introStoryId: 'boss_purrdition_intro',
    defeatStoryId: 'boss_purrdition_defeat',
    firstIntro: [
      {
        speaker: 'purrdition',
        text: "A terrier? Wait—you're the mutt whose cheap compass locked onto my magnetized brass crown!",
      },
      {
        speaker: 'barnaby',
        text: 'YOUR CROWN?! I flew through spiders and lava for a glorified fridge magnet?! Hand it over!',
      },
    ],
    repeatIntros: [
      {
        speaker: 'purrdition',
        text: 'Still chasing my crown, hound? I admire the stubbornness—now perish dramatically!',
      },
      {
        speaker: 'purrdition',
        text: 'An encore already? Fine—dim the hellfire and cue the menacing pipe organ!',
      },
    ],
    phase2: [
      {
        speaker: 'purrdition',
        text: 'How dare you chip the sovereign filigree! Witness true feline melodrama!',
      },
    ],
    phase3: [
      {
        speaker: 'purrdition',
        text: 'My cape! My theatrical lighting! Kneel before the Crimson Sovereign, you furry menace!',
      },
    ],
    firstDefeat: [
      {
        speaker: 'purrdition',
        text: 'Nooo! My magnetized crown! Wait—now your silly compass finally points UP! Shoo, go home!',
      },
      {
        speaker: 'barnaby',
        text: "Aha! North-by-kennel! Only took four cat empires to fix a compass. Dinner's gonna taste amazing!",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: "Crown demagnetized, pockets full of loot—now THAT'S how you wrap a detour!",
      },
      {
        speaker: 'purrdition',
        text: 'Fine, fine, take the spoils! Just please stop knocking over my candelabras!',
      },
    ],
  },
  boss_nyx_void: {
    introStoryId: 'boss_nyx_void_intro',
    defeatStoryId: 'boss_nyx_void_defeat',
    firstIntro: [
      {
        speaker: 'barnaby',
        text: "WAIT A SECOND—Nyx?! From the '28 Cross-County Air-Mail Derby?! What on earth are YOU doing in outer space under a volcano?!",
      },
      {
        speaker: 'nyx_void',
        text: "Still barking out of formation, Barnaby? Someone had to bring proper brass order to the Endless Dark—and I STILL owe you for clipping my tail-fin!",
      },
      {
        speaker: 'barnaby',
        text: "That was FOUR YEARS AGO and you turned into my lane! Also—HOW did you even get a dreadnought down here?!",
      },
    ],
    repeatIntros: [
      {
        speaker: 'nyx_void',
        text: 'Deeper still, Barnaby? My astrolabe has added new rings since our last rematch.',
      },
      {
        speaker: 'barnaby',
        text: "Seriously, Nyx, I'm still baffled—do you commute down the lava shaft or is there a back stairs?",
      },
    ],
    phase2: [
      {
        speaker: 'nyx_void',
        text: 'Still dodging like a county-fair barnstormer! Align the outer brass rings!',
      },
    ],
    phase3: [
      {
        speaker: 'nyx_void',
        text: 'Total Eclipse! Let us settle that derby trophy once and for all, Barnaby!',
      },
    ],
    firstDefeat: [
      {
        speaker: 'nyx_void',
        text: 'Hmph... cracked my brass meridian AGAIN! Enjoy your spoils, old rival—I shall refit deeper below.',
      },
      {
        speaker: 'barnaby',
        text: "She's diving even deeper into the stars! I STILL have zero idea why my old flight-school nemesis owns a void abyss!",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'nyx_void',
        text: 'Another eclipse shattered! Descend ten fathoms more, Barnaby—I am not losing twice in the same stratum!',
      },
      {
        speaker: 'barnaby',
        text: 'Astrolabe grounded, pockets sparkling! Still no explanation why she lives in space!',
      },
    ],
  },
  boss_maw_leviathan: {
    introStoryId: 'boss_charybdis_intro',
    defeatStoryId: 'boss_charybdis_defeat',
    firstIntro: [
      {
        speaker: 'barnaby',
        text: "Great biscuits—THAT'S what swallowed the whole sky-floor?! An angler-catfish the size of a battleship!",
      },
      {
        speaker: 'charybdis',
        text: 'Little brass spark... drifting into the trench where stars go to sink. Follow my lantern.',
      },
    ],
    repeatIntros: [
      {
        speaker: 'charybdis',
        text: 'The brass hound returns to the abyssal current. Let us test your hull against the jaws.',
      },
      {
        speaker: 'barnaby',
        text: "Back again, Charybdis! Mind coughing up a custom weapon chassis this round?",
      },
    ],
    phase2: [
      {
        speaker: 'charybdis',
        text: 'Brighter burns the angler-lure... slip the notched gate or be swallowed whole!',
      },
    ],
    phase3: [
      {
        speaker: 'charybdis',
        text: 'Twin lanterns! Twin jaws! No biplane outruns the Maw!',
      },
    ],
    firstDefeat: [
      {
        speaker: 'charybdis',
        text: 'Hrrrgh... my lantern cracked! Sink deeper, terrier—even I guard only the upper gullet.',
      },
      {
        speaker: 'barnaby',
        text: "Look at those glowing Abyssal Shards! Wait—is that golden light shining UP from the bottom of the trench?",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'Lantern out, chase chassis secured! Do we press deeper or haul these Shards back to the bench?',
      },
      {
        speaker: 'charybdis',
        text: 'A sharp bite for so small a hound... the deeper trench awaits you.',
      },
    ],
  },
  boss_solarius_light: {
    introStoryId: 'boss_solarius_light_intro',
    defeatStoryId: 'boss_solarius_light_defeat',
    firstIntro: [
      {
        speaker: 'solarius',
        text: 'A grease-stained terrier climbs past the abyss into the Radiant Spire? How delightfully presumptuous.',
      },
      {
        speaker: 'barnaby',
        text: "Hold on—golden stained-glass wings and a cathedral cruiser?! Uncle Buster's compass REALLY took the scenic route!",
      },
    ],
    repeatIntros: [
      {
        speaker: 'solarius',
        text: 'The Choir-Bells chime your return, little winghound. Let us weigh your Keystone against the Crown of Dawn.',
      },
      {
        speaker: 'barnaby',
        text: 'Polished my goggles and brought extra rivets, Solarius—ready for another round of stained-glass aerobatics!',
      },
    ],
    phase2: [
      {
        speaker: 'solarius',
        text: 'Refract the choir relays! No shadow survives the meridian lattice!',
      },
    ],
    phase3: [
      {
        speaker: 'solarius',
        text: 'Crown of Dawn at full zenith! Dance through the prisms, hound of brass!',
      },
    ],
    firstDefeat: [
      {
        speaker: 'solarius',
        text: 'Splendid flying... my halo-glass rings true! Take these Solar Seals—awaken your Keystone and ascend the higher Crowns.',
      },
      {
        speaker: 'barnaby',
        text: "Now THAT'S a proper skylight! Solar Seals and a Keystone Relic—wait till the Forge bench sees this!",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'solarius',
        text: 'Your wings hold steady even against the zenith. Higher Solar Crowns await your daring, ace.',
      },
      {
        speaker: 'barnaby',
        text: 'Crown cracked, Solar Seals secured! Back to the Forge or straight up to the next Crown?',
      },
    ],
  },
  boss_vault_king: {
    introStoryId: 'boss_vault_king_intro',
    defeatStoryId: 'boss_vault_king_defeat',
    firstIntro: [
      {
        speaker: 'vault_king',
        text: 'An unlicensed biplane auditing the Imperial Sky-Treasury? Unthinkable! Open the bullion chutes!',
      },
      {
        speaker: 'barnaby',
        text: 'Whoa—a flying bank vault with brass broadsides! Hope my propwash likes loose change!',
      },
    ],
    repeatIntros: [
      {
        speaker: 'vault_king',
        text: 'Back to default on your airspace tariff, little hound? Let the Coin-Cascade balance your ledger!',
      },
      {
        speaker: 'barnaby',
        text: 'Never met a piggy bank I could not crack open—watch the bullion bars!',
      },
    ],
    phase2: [
      {
        speaker: 'vault_king',
        text: 'Engage the Treasury Dial! Seal the vault doors and weigh down his wings!',
      },
    ],
    phase3: [
      {
        speaker: 'vault_king',
        text: 'Full bullion liquidation! Drown the sky in solid gold!',
      },
    ],
    firstDefeat: [
      {
        speaker: 'vault_king',
        text: 'My sovereign bullion! My spotless quarterly ledger—ruined by a terrier!',
      },
      {
        speaker: 'barnaby',
        text: 'Vault cracked! That ought to keep the Hangar stocked in brass rivets for weeks!',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'vault_king',
        text: 'Audit adjourned! Take your spoils and stay out of my vault lanes!',
      },
      {
        speaker: 'barnaby',
        text: 'Another vault door popped clean off its hinges!',
      },
    ],
  },
};

const ROMAN_FORMS = ['', 'I', 'II', 'III', 'IV', 'V'] as const;

export function getBossIntroChatter(
  bossKind: ActBossKind,
  seenChatterIds: ReadonlyArray<string>,
  evolutionTier?: 1 | 2 | 3 | 4 | 5
): { transmission: RadioTransmission; markSeenId?: string } {
  const script = BOSS_SCRIPTS[bossKind];
  const isFirst = !seenChatterIds.includes(script.introStoryId);
  if (isFirst) {
    return {
      transmission: {
        id: `${script.introStoryId}_first`,
        priority: 'story',
        lines: script.firstIntro,
      },
      markSeenId: script.introStoryId,
    };
  }
  if (bossKind === 'boss_nyx_void' && evolutionTier && evolutionTier >= 2) {
    const formRoman = ROMAN_FORMS[evolutionTier] ?? 'II';
    const formExchanges: Record<number, RadioLine[]> = {
      2: [
        {
          speaker: 'nyx_void',
          text: `Form ${formRoman} calibrated, Barnaby—twin astrolabe rings and sharper gravity wells!`,
        },
        {
          speaker: 'barnaby',
          text: "Wait, you brought a whole refit crew down here too?! Where are you even ordering brass rivets from?!",
        },
      ],
      3: [
        {
          speaker: 'nyx_void',
          text: `Form ${formRoman} awakens! Dual Void Wells and sweeping meridian beams await your wings!`,
        },
      ],
      4: [
        {
          speaker: 'nyx_void',
          text: `Behold Form ${formRoman}, old rival—rift-step drives and Tier-2 escorts straight from the abyss!`,
        },
      ],
      5: [
        {
          speaker: 'nyx_void',
          text: `Form ${formRoman}, Eclipse Ascendant! Every star in the Endless Dark answers to this dreadnought, Barnaby!`,
        },
        {
          speaker: 'barnaby',
          text: "All this over one silver derby cup?! Alright, Nyx—let's see what Form Five's got!",
        },
      ],
    };
    return {
      transmission: {
        id: `${script.introStoryId}_form_${evolutionTier}_${Date.now()}`,
        priority: 'event',
        lines: formExchanges[evolutionTier] ?? [pickRandom(script.repeatIntros)],
      },
    };
  }
  return {
    transmission: {
      id: `${script.introStoryId}_repeat_${Date.now()}`,
      priority: 'event',
      lines: [pickRandom(script.repeatIntros)],
    },
  };
}

export function getBossPhaseChatter(
  bossKind: ActBossKind,
  phase: 2 | 3
): RadioTransmission {
  const script = BOSS_SCRIPTS[bossKind];
  const pool = phase === 2 ? script.phase2 : script.phase3;
  return {
    id: `${bossKind}_phase_${phase}_${Date.now()}`,
    priority: 'event',
    lines: [pickRandom(pool)],
  };
}

export function getBossDefeatChatter(
  bossKind: ActBossKind,
  seenChatterIds: ReadonlyArray<string>,
  evolutionTier?: 1 | 2 | 3 | 4 | 5
): { transmission: RadioTransmission; markSeenId?: string } {
  const script = BOSS_SCRIPTS[bossKind];
  const isFirst = !seenChatterIds.includes(script.defeatStoryId);
  if (isFirst) {
    return {
      transmission: {
        id: `${script.defeatStoryId}_first`,
        priority: 'story',
        lines: script.firstDefeat,
      },
      markSeenId: script.defeatStoryId,
    };
  }
  if (bossKind === 'boss_nyx_void' && evolutionTier === 5) {
    return {
      transmission: {
        id: `${script.defeatStoryId}_form5_${Date.now()}`,
        priority: 'story',
        lines: [
          {
            speaker: 'nyx_void',
            text: 'Impossible—even Form V of the Nadir Spire undone by a brass biplane! Take the crown of the dark, ace.',
          },
          {
            speaker: 'barnaby',
            text: "Depth 50 cleared! Not bad for a terrier who only took a wrong turn looking for dinner!",
          },
        ],
      },
    };
  }
  return {
    transmission: {
      id: `${script.defeatStoryId}_repeat_${Date.now()}`,
      priority: 'story',
      lines: [pickRandom(script.repeatDefeats)],
    },
  };
}

export function getBossSpeakerId(bossKind: ActBossKind): RadioSpeakerId {
  return BOSS_KIND_TO_SPEAKER[bossKind];
}

const BOSS_SPECIAL_ATTACK_LINES: Partial<
  Record<ActBossKind, Record<string, { first: string; repeats: ReadonlyArray<string> }>>
> = {
  boss_zeppelin: {
    imperial_yarn_ball: {
      first: 'Taste my ball, flying terrier!',
      repeats: [
        'Behold Imperial ordnance—taste my ball!',
        'Catch THIS yarn-ball, mangy hound!',
        'Duck, little dog! My ball waits for no one!',
      ],
    },
  },
  boss_arachne: {
    silk_loom_trap: {
      first: 'Hold still, noisy fly—let me hem your wings!',
      repeats: [
        'Tangled in silk, skewered in amethyst—exquisite!',
        'Stop twitching! You are ruining my crystal embroidery!',
        'Thread the needle, little pup—if you can!',
      ],
    },
    brood_hatch: {
      first: 'Rise, my little darlings—snip his tailfeathers!',
      repeats: [
        'Dinner bell, hatchlings! Fetch me that biplane!',
        'Out of the cocoons, kittens—play with the doggy!',
      ],
    },
  },
  boss_ignis: {
    crucible_slam: {
      first: 'Brace for impact, dog-iron! CRUCIBLE METEOR SLAM!',
      repeats: [
        'Redline thrusters! Feel the weight of the Iron Anvil!',
        'Lock the blast crater—nowhere to run, flying terrier!',
        'Twelve hundred tons of feline foundry fury coming down!',
      ],
    },
    tectonic_caldera: {
      first: 'The crucible cracks! Watch your paws, pup!',
      repeats: [
        'Stomp the anvil—let the caldera roar!',
        'No safe floor in my forge, flying terrier!',
      ],
    },
  },
  boss_purrdition: {
    crimson_lightning: {
      first: 'Behold the Crimson Hose of Purr-dition! Fry, little hound!',
      repeats: [
        'Dance beneath my Crimson Lightning, mortal pup!',
        'Not even nine lives could dodge this voltage!',
        'High-voltage damnation—straight from the Sanctum!',
      ],
    },
    bone_cage_smash: {
      first: 'Trapped in my Bone-Cage—kneel before the Paw of Doom!',
      repeats: [
        'Find the emerald gate, little dog—before the sky falls!',
        'No catnip, no mercy—Sovereign Smash!',
      ],
    },
  },
  boss_nyx_void: {
    void_wells: {
      first: 'Pull inward, little star—feel the Void Wells close!',
      repeats: [
        'Gravity bends to my astrolabe—break free if you can!',
        'Collapse the orbit! Nowhere to drift, terrier!',
      ],
    },
    astrolabe_beams: {
      first: 'Meridians aligned—behold the Astrolabe Eclipse Sweep!',
      repeats: [
        'Twin golden horizons—slice the airspace!',
        'Mind the brass beams, little pilot!',
      ],
    },
    rift_step: {
      first: 'Too slow—my flagship sails between the stars!',
      repeats: [
        'Blink and you miss the constellation!',
        'Rift-step! Catch my shadow, hound!',
      ],
    },
    lunar_cleave: {
      first: 'Hugging the edge? My crescent blades carve every flank!',
      repeats: [
        'No safe corners beneath an eclipse sky!',
        'Lunar flank-cleave—fly to the center if you dare!',
      ],
    },
  },
  boss_maw_leviathan: {
    lantern_ring_gate: {
      first: 'Watch the amber notch, little spark—the Abyssal Lantern blooms!',
      repeats: [
        'Step through the notched gate—the trench closes around you!',
        'My angler-lure pulls every stray wing!',
      ],
    },
    jaw_snap_barrage: {
      first: 'Hold that altitude and my lateral jaws will snap it shut!',
      repeats: [
        'Cross-current fangs! Dive above or below the rail!',
        'Snap shut the trench lane!',
      ],
    },
  },
  boss_solarius_light: {
    prism_relays: {
      first: 'Set the Stained-Glass Relays! Read the golden lines before they sing!',
      repeats: [
        'Refracted lattice—mind the prism anchors!',
        'Cross-beams of the Choir! Thread the stained glass!',
      ],
    },
    pendulum_curtain: {
      first: 'The Solar Choir swings—feel the pendulum chime across your wings!',
      repeats: [
        'Counter-swing of the Dawn Pendulum!',
        'No safe corner beneath the golden bell!',
      ],
    },
    halo_ricochet: {
      first: 'Thread the notched halo—and watch the cathedral walls bank the sun-discs!',
      repeats: [
        'Notched halos and banking sun-discs—fly true, terrier!',
        'Every wall reflects the Eternal Light!',
      ],
    },
  },
  boss_vault_king: {
    coin_cascade: {
      first: 'Open the gilded coin chutes! Try threading four cannons of sovereign gold!',
      repeats: [
        'Coin-Cascade sweeping the lane!',
        'Mind the bullion stream, little terrier!',
      ],
    },
    vault_lockbox: {
      first: 'Seal the Vault Lockbox! Heavy bullion bars incoming!',
      repeats: [
        'Vault seals armed—clear the detonation circles!',
        'Solid gold bars dead ahead!',
      ],
    },
    treasury_dial: {
      first: 'Spin the Treasury Dial! Counter-rotating spokes of minted brass!',
      repeats: [
        'The Vault Dial turns against you!',
        'Read the counter-spin or pay the tariff!',
      ],
    },
  },
};

export function getBossSpecialAttackChatter(
  bossKind: ActBossKind,
  attackId: string,
  castIndex = 0
): RadioTransmission | null {
  const spec = BOSS_SPECIAL_ATTACK_LINES[bossKind]?.[attackId];
  if (!spec) return null;
  const text = castIndex <= 0 ? spec.first : pickRandom(spec.repeats);
  return {
    id: `${bossKind}_${attackId}_${castIndex}_${Date.now()}`,
    priority: 'event',
    lines: [
      {
        speaker: BOSS_KIND_TO_SPEAKER[bossKind],
        text,
        durationSec: 3.3,
      },
    ],
  };
}

// ==================== GILDED BARON IN-FLIGHT & BAZAAR CHATTER ====================

const BARON_FLIGHT_LINES = {
  arrivalFirst: [
    {
      speaker: 'gilded_baron' as const,
      text: 'Make way, sky-peasants! Premium contraband coming through—no window shopping!',
    },
    {
      speaker: 'barnaby' as const,
      text: "Hey, that's the Gilded Baron! Crack his barge open and he'll practically beg to trade!",
    },
  ],
  arrivalRepeat: [
    {
      speaker: 'gilded_baron' as const,
      text: 'Luxury cargo passing through! Keep your paws off my brocade, terrier!',
    },
    {
      speaker: 'barnaby' as const,
      text: 'The Gilded Baron! Quick—give his hull a friendly tap so he opens shop!',
    },
  ],
  cracked: [
    {
      speaker: 'gilded_baron' as const,
      text: 'My velvet upholstery! Fine, fine—dock beside the barge and spend your Brass Scrip, ruffian!',
    },
    {
      speaker: 'gilded_baron' as const,
      text: "Ow! Watch the gold trim! Alright, I'm open—special 'please stop shooting' prices!",
    },
  ],
  escaped: [
    {
      speaker: 'gilded_baron' as const,
      text: 'Ta-ta, little dog! Too slow for premium feline commerce—catch me next sortie!',
    },
    {
      speaker: 'gilded_baron' as const,
      text: 'Ha! Not a scratch on the velvet! My bargains sail on to richer skies!',
    },
  ],
};

export function getBaronFlightChatter(
  event: 'arrival' | 'cracked' | 'escaped',
  seenChatterIds: ReadonlyArray<string>
): { transmission: RadioTransmission; markSeenId?: string } {
  if (event === 'arrival') {
    const storyId = 'baron_first_sighting';
    if (!seenChatterIds.includes(storyId)) {
      return {
        transmission: {
          id: `${storyId}_first`,
          priority: 'event',
          lines: BARON_FLIGHT_LINES.arrivalFirst,
        },
        markSeenId: storyId,
      };
    }
    return {
      transmission: {
        id: `baron_arrival_${Date.now()}`,
        priority: 'event',
        lines: [pickRandom(BARON_FLIGHT_LINES.arrivalRepeat)],
      },
    };
  }

  if (event === 'cracked') {
    return {
      transmission: {
        id: `baron_cracked_${Date.now()}`,
        priority: 'event',
        lines: [pickRandom(BARON_FLIGHT_LINES.cracked)],
      },
    };
  }

  return {
    transmission: {
      id: `baron_escaped_${Date.now()}`,
      priority: 'event',
      lines: [pickRandom(BARON_FLIGHT_LINES.escaped)],
    },
  };
}

const BAZAAR_SPEECH_POOLS: Record<BazaarSpeechEvent, ReadonlyArray<string>> = {
  open: [
    "Welcome to the Gilded Baron Bazaar! You shoot my hull, I empty your pockets—fair's fair!",
    'Fresh contraband, barely singed! And kindly stop eyeing the brass compass on my counter.',
    "Ah, my favorite flying menace! Step right up—everything is strictly 'fell off a zeppelin' certified.",
  ],
  buy: [
    "Splendid taste! No refunds, no warranties, and don't point that at my barge.",
    'Brass Scrip received! Pleasure doing wildly questionable business with you, hound.',
    'Sold! May it turn my rivals into very lucrative scrap piles.',
  ],
  buy_special: [
    "Ooh, the Next-Act Import! Smuggled straight from deeper skies—don't tell the local warlords!",
    "Snapped up my Special Deal? You've got a keen nose for forbidden bargains, terrier!",
  ],
  restock: [
    'Shaking out the secret velvet drawers—fresh stock, freshly overpriced!',
    "One crate of 'definitely legal' backup ordnance, coming right up!",
  ],
  salvage: [
    "Ooh, shiny junk! One dog's spare rivets are this Persian's retirement fund.",
    "I'll melt that straight into lovely Brass Scrip. Keep bringing me your clutter!",
  ],
  broke: [
    'Short on Brass Scrip, eh? Try salvaging spare parts in the Quick Salvage tab!',
    'No credit for canines, darling—scrap a few spares or crack my barge harder next time!',
  ],
};

export function pickBazaarSpeechLine(
  event: BazaarSpeechEvent,
  previousLine?: string
): string {
  return pickRandom(BAZAAR_SPEECH_POOLS[event], previousLine);
}

// ==================== EXCEPTIONAL DROP CHATTER (MAX 1/STAGE + CHANCE) ====================

const EXCEPTIONAL_DROP_QUIPS: Record<ExceptionalDropReason, ReadonlyArray<string>> = {
  chase: [
    'Whoa—an ahead-of-schedule piece! Somebody downstairs is gonna miss this!',
    "Now THAT'S contraband! That item level shouldn't even be legal in this Act!",
    'Hot dog! Found something way above this airspace grade!',
  ],
  ace: [
    'Ooh, Ace-Grade! Shiny enough to polish my goggles in!',
    "Now we're cooking with aviation fuel—that's a keeper!",
    'Ace-Grade hardware! Uncle Buster would weep tears of brass!',
  ],
  weapon: [
    "Fresh airframe chassis! Can't wait to rivet some nonsense onto this beauty.",
    'New weapon rig! Let me see how many bad ideas I can chain into those slots.',
    'Ooh, fresh frame! Time to give those cats something noisy to write home about.',
  ],
};

/**
 * Evaluates whether a newly collected drop qualifies for an exceptional drop quip
 * and rolls a tasteful trigger chance (caller enforces max 1 per stage).
 */
export function evaluateExceptionalDropChatter(params: {
  kind: 'weapon' | 'module' | 'cube' | 'relic';
  rarity: Rarity;
  itemLevel: number;
  stageAreaLevel: number;
  equippedWeaponIlvl: number;
  equippedWeaponSlots: number;
  weaponSlots?: number;
  alreadyQuippedThisStage: boolean;
  seenChatterIds: ReadonlyArray<string>;
}): { transmission: RadioTransmission; markSeenId?: string } | null {
  if (params.alreadyQuippedThisStage) return null;

  const isChase =
    params.rarity === 'mythic' ||
    params.rarity === 'warden' ||
    (params.kind !== 'weapon' && params.itemLevel >= params.stageAreaLevel + 4);
  const isAce = params.rarity === 'ace';
  const isStandoutWeapon =
    params.kind === 'weapon' &&
    (params.rarity !== 'standard' ||
      params.itemLevel > params.equippedWeaponIlvl ||
      (params.weaponSlots ?? 0) > params.equippedWeaponSlots);

  let reason: ExceptionalDropReason | null = null;
  let triggerChance = 0;

  if (isChase) {
    reason = 'chase';
    triggerChance = 0.85;
  } else if (isAce) {
    reason = 'ace';
    triggerChance = 0.65;
  } else if (isStandoutWeapon) {
    reason = 'weapon';
    triggerChance = 0.55;
  }

  if (!reason) return null;

  const firstDropStoryId = 'first_exceptional_drop';
  const guaranteedFirst = !params.seenChatterIds.includes(firstDropStoryId);
  if (!guaranteedFirst && Math.random() > triggerChance) {
    return null;
  }

  return {
    transmission: {
      id: `exceptional_drop_${reason}_${Date.now()}`,
      priority: 'drop',
      lines: [
        {
          speaker: 'barnaby',
          text: pickRandom(EXCEPTIONAL_DROP_QUIPS[reason]),
          durationSec: 4.4,
        },
      ],
    },
    markSeenId: guaranteedFirst ? firstDropStoryId : undefined,
  };
}

// ==================== ENDGAME BOUNTY DISPATCH CHATTER ====================

export function getWarrantFoundChatter(stageLabel: string): RadioTransmission {
  return {
    id: `warrant_found_${Date.now()}`,
    priority: 'event',
    lines: [
      {
        speaker: 'barnaby',
        text: `Wax-sealed Bounty Warrant! High-stakes contract just stamped over ${stageLabel}—locked rig, one shot, escrow spoils!`,
        durationSec: 5.0,
      },
    ],
  };
}

export function getDoubleBossIntroChatter(): RadioTransmission {
  return {
    id: `double_boss_intro_${Date.now()}`,
    priority: 'event',
    lines: [
      {
        speaker: 'barnaby',
        text: 'Two flagship silhouettes on the horizon?! Twin-Crown Bounty wasn’t kidding—keep your wings sharp!',
        durationSec: 4.6,
      },
    ],
  };
}

// ==================== THE FINAL MAW & ETERNAL LIGHT BREACH CHATTER ====================

export function getMawIntroChatter(
  startDepth: number,
  seenChatterIds: ReadonlyArray<string>
): { transmission: RadioTransmission; markSeenId?: string } {
  const firstId = 'final_maw_first_descent';
  if (!seenChatterIds.includes(firstId)) {
    return {
      transmission: {
        id: `${firstId}_first`,
        priority: 'story',
        lines: [
          {
            speaker: 'barnaby',
            text: "Past Depth 50 and straight into the Final Maw! No junk clutter down here—just pure glowing Abyssal Shards and whatever lurks every fifth fathom.",
          },
          {
            speaker: 'barnaby',
            text: "Uncle Buster's compass is pointing straight at a golden glow way below. Let's crack some hulls and see what's down there!",
          },
        ],
      },
      markSeenId: firstId,
    };
  }
  return {
    transmission: {
      id: `final_maw_launch_${startDepth}_${Date.now()}`,
      priority: 'event',
      lines: [
        {
          speaker: 'barnaby',
          text:
            startDepth > 1
              ? `Drop-Winch engaged—launching straight into Maw Depth M-${startDepth}! Shards are rich down here!`
              : 'Diving into the Final Maw! Two crisp waves per fathom, Charybdis every fifth—keep those wings nimble!',
          durationSec: 4.2,
        },
      ],
    },
  };
}

export function getMawVoidInversionChatter(
  seenChatterIds: ReadonlyArray<string>
): { transmission: RadioTransmission; markSeenId?: string } | null {
  const breachId = 'final_maw_void_inversion_m10';
  if (seenChatterIds.includes(breachId)) return null;
  return {
    transmission: {
      id: `${breachId}_first`,
      priority: 'story',
      lines: [
        {
          speaker: 'barnaby',
          text: "WAIT A MINUTE—the darkness just flipped inside out! That's not void below M-10... that's pure golden sunlight pouring up from the abyss!",
        },
        {
          speaker: 'barnaby',
          text: "The Eternal Light! Build the Celestial Compass back at the Abyssal Refit bench—we're punching straight through that sky next!",
        },
      ],
    },
    markSeenId: breachId,
  };
}

export function getEternalLightIntroChatter(
  stageNum: number,
  crown: number,
  seenChatterIds: ReadonlyArray<string>
): { transmission: RadioTransmission; markSeenId?: string } {
  const firstId = 'eternal_light_first_ascent';
  if (!seenChatterIds.includes(firstId)) {
    return {
      transmission: {
        id: `${firstId}_first`,
        priority: 'story',
        lines: [
          {
            speaker: 'barnaby',
            text: "Whoa—straight through the bottom of the abyss and right out into a golden sky-cathedral! Look at those brass astrolabes!",
          },
          {
            speaker: 'barnaby',
            text: "Solar Seals, Choir-Hawks, and Keystone Relics at the top of the Spire. Keep your eyes on the prism lines—tally-ho!",
          },
        ],
      },
      markSeenId: firstId,
    };
  }
  const crownRoman = ROMAN_FORMS[crown] ?? 'I';
  return {
    transmission: {
      id: `eternal_light_launch_${stageNum}_c${crown}_${Date.now()}`,
      priority: 'event',
      lines: [
        {
          speaker: 'barnaby',
          text:
            stageNum === 10
              ? `Spire Summit L-10 · Crown ${crownRoman}! Arch-Seraph Solarius is waiting at the zenith—let's ring the cathedral bells!`
              : stageNum === 5
                ? `Mid-Spire L-5 · Crown ${crownRoman}! Solarius's Solar Herald is ahead—time to claim our Keystone spoils!`
                : `Ascending Spire Stage L-${stageNum} on Solar Crown ${crownRoman}! Watch those prism tripwires and banking sun-discs!`,
          durationSec: 4.1,
        },
      ],
    },
  };
}
