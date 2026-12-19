import { isBossKind, type BossKind } from './enemies/enemyMeta';
import type { EnemyKind } from './engineState';
import type { CrestId, FactionId } from './factions';
import { FACTIONS, getFactionFlightLogStamp } from './factions';
import {
  ARMOR_TUTORIAL_COPY,
  DEFENSE_STAGE_COPY,
  STAGE_ONE_COMBAT_COPY,
} from './tutorialCopy';
import type { BountyPillar, Rarity } from './types';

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
  | 'gilded_baron'
  | 'odile_fairweather'
  | 'aldous_thrimble'
  | 'vellum_pike'
  | 'rook_calloway';

export type RadioPriority = 'story' | 'event' | 'drop';

export type PortraitMood =
  | 'neutral'
  | 'talking'
  | 'fierce'
  | 'proud'
  | 'alert'
  | 'smug';

export interface RadioSpeakerProfile {
  id: RadioSpeakerId;
  name: string;
  role: string;
  /**
   * Painted gouache portrait. Optional: faction issuers and Rook ship with an SVG
   * insignia crest (`crestId`) until painted art exists (workshop D3.1).
   */
  portraitUrl?: string;
  /** SVG insignia crest rendered by `FactionCrest` when there is no painted portrait. */
  crestId?: CrestId;
  /** Optional alternate painted portrait frames keyed by reactive mood */
  expressionPortraits?: Partial<Record<PortraitMood, string>>;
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
  /** Optional explicit portrait expression mood */
  mood?: PortraitMood;
}

export interface RadioTransmission {
  id: string;
  priority: RadioPriority;
  lines: RadioLine[];
  /** When true, plays immediately even while a HUD briefing banner is holding ambient chatter. */
  bypassHold?: boolean;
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
    portraitUrl: './src/assets/images/barnaby_pilot_portrait_v2_1797019761337.jpg',
    expressionPortraits: {
      proud: './src/assets/images/hangar_barnaby_proud_grin_1796911249065.jpg',
      fierce: './src/assets/images/hangar_barnaby_forge_goggles_1796911246364.jpg',
      alert: './src/assets/images/hangar_barnaby_forge_goggles_1796911246364.jpg',
    },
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
    portraitUrl: './src/assets/images/portrait_charybdis_maw_1796833547109.jpg',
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
    portraitUrl: './src/assets/images/portrait_solarius_light_1797043596528.jpg',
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
  odile_fairweather: {
    id: 'odile_fairweather',
    name: 'Odile Fairweather',
    role: 'Postmistress, Winghound Post',
    crestId: 'post',
    initials: 'OF',
    borderHex: '#E8735A',
    nameHex: '#FDBA9F',
    chirpPitchHz: 690,
    chirpVoice: 'hero',
  },
  aldous_thrimble: {
    id: 'aldous_thrimble',
    name: 'Aldous Thrimble',
    role: 'Actuary, Cloudline Underwriters',
    crestId: 'underwriters',
    initials: 'AT',
    borderHex: '#7DD3FC',
    nameHex: '#BAE6FD',
    chirpPitchHz: 560,
    chirpVoice: 'merchant',
  },
  vellum_pike: {
    id: 'vellum_pike',
    name: 'Vellum Pike',
    role: 'Undersecretary, Sky-Treasury',
    crestId: 'treasury',
    initials: 'VP',
    borderHex: '#C4B5FD',
    nameHex: '#DDD6FE',
    chirpPitchHz: 410,
    chirpVoice: 'boss',
  },
  rook_calloway: {
    id: 'rook_calloway',
    name: 'Rook Calloway',
    role: 'The Sable Lurcher',
    crestId: 'rook',
    initials: 'RC',
    borderHex: '#A3E635',
    nameHex: '#D9F99D',
    chirpPitchHz: 540,
    chirpVoice: 'merchant',
  },
};

export function resolveSpeakerPortraitUrl(
  speakerId: RadioSpeakerId,
  mood: PortraitMood = 'neutral'
): string | undefined {
  const speaker = RADIO_SPEAKERS[speakerId];
  return speaker.expressionPortraits?.[mood] ?? speaker.portraitUrl;
}

export function resolveRadioPortraitMood(
  transmissionId: string,
  priority: RadioPriority,
  line: RadioLine
): PortraitMood {
  if (line.mood) return line.mood;

  const speaker = RADIO_SPEAKERS[line.speaker];
  const idLower = transmissionId.toLowerCase();
  const textLower = line.text.toLowerCase();

  if (speaker.chirpVoice === 'merchant') {
    return /broke|short|tab|scrip|empty/.test(textLower) ? 'alert' : 'smug';
  }

  if (priority === 'drop') {
    return 'proud';
  }

  if (
    /defeat|victory|clear|complete|win|extract|crown/.test(idLower)
  ) {
    return speaker.chirpVoice === 'boss' ? 'fierce' : 'proud';
  }

  if (
    /phase|enrage|half_hp|low_hp|warning|alert|intercept|ambush/.test(idLower)
  ) {
    return speaker.chirpVoice === 'boss' ? 'fierce' : 'alert';
  }

  if (speaker.chirpVoice === 'boss') {
    if (/boss_|intro|taunt|spawn/.test(idLower)) {
      return /fire|burn|pin|kneel|sink|shatter|liquidate|sentence|melt/.test(
        textLower
      )
        ? 'fierce'
        : 'smug';
    }
    return 'fierce';
  }

  if (
    /watch|brace|hull|tight|goggles|trench|horizon|flagship/.test(
      textLower
    )
  ) {
    return 'alert';
  }

  if (
    /sweet|clean haul|prime brass|payday|bells|framed|settled/.test(
      textLower
    )
  ) {
    return 'proud';
  }

  return 'talking';
}

/** Alias kept for existing call sites; the source of truth is `enemies/enemyMeta.ts`. */
export type ActBossKind = BossKind;

const BOSS_KIND_TO_SPEAKER: Record<ActBossKind, RadioSpeakerId> = {
  boss_zeppelin: 'baron_whiskers',
  boss_arachne: 'arachne',
  boss_ignis: 'ignis',
  boss_purrdition: 'purrdition',
  boss_nyx_void: 'nyx_void',
  boss_maw_leviathan: 'charybdis',
  boss_solarius_light: 'solarius',
  boss_vault_king: 'vault_king',
  boss_rook: 'rook_calloway',
};

export function isActBossKind(kind: EnemyKind): kind is ActBossKind {
  return isBossKind(kind);
}

/** Crisp reading duration scaled by length (~3.8s to ~6.2s per line). */
export function computeRadioLineDurationSec(line: RadioLine): number {
  if (typeof line.durationSec === 'number' && line.durationSec > 0) {
    return line.durationSec;
  }
  return Math.max(3.8, Math.min(6.2, 2.7 + line.text.length * 0.036));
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
        text: "Dusk mail run to Elm Street, simple enough. Except Uncle Buster's compass is pointing straight at the clouds below us.",
      },
      {
        speaker: 'barnaby',
        text: "Either the sky-lanes shifted, or Buster left another shortcut off the charts. Let's have a look.",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Back over the twilight deck. Good wind, bad company.',
      },
      {
        speaker: 'barnaby',
        text: "Quick salvage hop through the Baron's toll lanes. Shouldn't take long.",
      },
      {
        speaker: 'barnaby',
        text: "Prop's running sweet and the cowl's cool. Up into the cloudline.",
      },
    ],
  },
  2: {
    storyId: 'act2_intro',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: 'Quartz chimneys and silk rigging under the cloud-deck. Definitely not Elm Street.',
      },
      {
        speaker: 'barnaby',
        text: "The needle's steady, though. Tight walls down here. Time to keep the stick gentle.",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Into the silk shafts. Keep the scarf tucked inside the cockpit.',
      },
      {
        speaker: 'barnaby',
        text: "Cavern air's cold and dry. Watch the ceiling threads.",
      },
      {
        speaker: 'barnaby',
        text: 'Back under the basalt. Plenty of lost freight tangled in these webs.',
      },
    ],
  },
  3: {
    storyId: 'act3_intro',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Updraft's hot enough to toast a biscuit on the cowling. Somebody's built a whole ironworks inside the mantle.",
      },
      {
        speaker: 'barnaby',
        text: "Buster's compass isn't wobbling anymore. Whatever's pulling it is right beneath this foundry.",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Back into the slag chimneys. Keep the engine lean in the heat.',
      },
      {
        speaker: 'barnaby',
        text: "Good scrap metal in these tunnels, if you don't mind singed paint.",
      },
      {
        speaker: 'barnaby',
        text: "Smells like hot brass and wet fur. Foundry shift's starting.",
      },
    ],
  },
  4: {
    storyId: 'act4_intro',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: 'Marble vaults under a volcano, and the compass needle is rattling against the glass.',
      },
      {
        speaker: 'barnaby',
        text: 'Whoever built a palace down here is sitting right on top of our signal.',
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Back through the cloister arches. Keep moving when the floor starts glowing.',
      },
      {
        speaker: 'barnaby',
        text: "Heavy air in the Sanctum. Still beats the Baron's toll booth.",
      },
      {
        speaker: 'barnaby',
        text: 'Red stone, tall pillars, angry clergy. Standard Tuesday.',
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
        text: 'The sanctum floor gave way to open stars. No ceiling, no wind, and brass astrolabes drifting in the dark.',
      },
      {
        speaker: 'barnaby',
        text: "Buster's journals weren't tall tales after all. Goggles down. Let's see what's drifting out here.",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Out past the Sanctum breach. Quiet air, sharp corners.',
      },
      {
        speaker: 'barnaby',
        text: 'Outer Rim. Watch for those Sphynx frames blinking across your nose.',
      },
    ],
  },
  2: {
    storyId: 'endless_dark_stratum_2',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Depth eleven. Half these hulls look like old Armada wrecks, only somebody's bolted dark brass over the seams.",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Twilight Echoes. Keep your eyes wide. Wreckage flies in formation down here.',
      },
    ],
  },
  3: {
    storyId: 'endless_dark_stratum_3',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Foundry cruisers this far below the crust. Nyx must be hauling slag straight out of Ignis's chimneys.",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Smoldering Abyss. Hot debris in cold starlight.',
      },
    ],
  },
  4: {
    storyId: 'endless_dark_stratum_4',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "Refitted cathedral hulls with faster winches. She's running out of airspace to hide behind.",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Sanctum Ruin. Watch the hook lanes and keep out of the gravity wells.',
      },
    ],
  },
  5: {
    storyId: 'endless_dark_stratum_5',
    firstVisit: [
      {
        speaker: 'barnaby',
        text: "The stars are bending inward down here. There's a trench below the dark, and something huge is breathing inside it.",
      },
      {
        speaker: 'barnaby',
        text: "Event Horizon. Nyx's whole meridian fleet is between us and the drop.",
      },
    ],
    repeatQuips: [
      {
        speaker: 'barnaby',
        text: 'Event Horizon. Stay off the edges when the astrolabes start turning.',
      },
    ],
  },
};

const DEPTH_15_T2_DEBUT_SCRIPT: { storyId: string; lines: RadioLine[] } = {
  // Keep legacy storyId so existing saves that already passed Depth 15 do not re-trigger
  storyId: 'endless_dark_nothing_makes_sense',
  lines: [
    {
      speaker: 'barnaby',
      text: 'Hold on. Those are Sky Armada tabbies and cavern hunters, flying wing-to-wing in black enamel and gold wire.',
    },
    {
      speaker: 'barnaby',
      text: "That's Nyx's rivet-work. She's been salvaging every downed fleet from the upper skies and refitting them for the dark.",
    },
  ],
};

export function getEndlessDarkIntroChatter(
  depth: number,
  stratumIndex: number,
  seenChatterIds: ReadonlyArray<string>
): { transmission: RadioTransmission; markSeenId?: string } | null {
  // Scripted Depth 15 reveal when Eclipse-refitted upper-stratum squadrons first appear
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
        text: 'Halt, unregistered biplane. You are crossing Imperial Whisker airspace without a toll-stamp.',
      },
      {
        speaker: 'barnaby',
        text: "Evening, Baron. Mind edging that gasbag to port? My compass says there's a draft right under you.",
      },
    ],
    repeatIntros: [
      {
        speaker: 'baron_whiskers',
        text: 'Back without a permit, terrier? Sound the brass horns.',
      },
      {
        speaker: 'baron_whiskers',
        text: 'Same tattered biplane, same unpaid tariff. Man the broadsides.',
      },
    ],
    phase2: [
      {
        speaker: 'baron_whiskers',
        text: 'Full steam to the turbines. Bring the forward batteries to bear.',
      },
    ],
    phase3: [
      {
        speaker: 'baron_whiskers',
        text: 'You dented the brass crest. Fire everything on the deck!',
      },
    ],
    firstDefeat: [
      {
        speaker: 'baron_whiskers',
        text: 'My flagship... my impeccably pressed pennant... I am filing a formal protest!',
      },
      {
        speaker: 'barnaby',
        text: 'Well, the clouds parted. Looks like a sheer shaft straight into the rock below. Down we go.',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: "Dirigible's down. Good brass on that hull, at least.",
      },
      {
        speaker: 'baron_whiskers',
        text: 'Not the starboard trim again. Do you know what copper leaf costs?',
      },
    ],
  },
  boss_arachne: {
    introStoryId: 'boss_arachne_intro',
    defeatStoryId: 'boss_arachne_defeat',
    firstIntro: [
      {
        speaker: 'arachne',
        text: "A brass biplane with a hound's crest on the rudder. I remember your uncle's wings, little terrier.",
      },
      {
        speaker: 'barnaby',
        text: "You saw Uncle Buster down here? Which way did he fly, ma'am?",
      },
    ],
    repeatIntros: [
      {
        speaker: 'arachne',
        text: 'Back in my parlor so soon, little pilot. You never did learn to knock.',
      },
      {
        speaker: 'arachne',
        text: 'Your propeller shreds my curtains every visit. Come closer.',
      },
    ],
    phase2: [
      {
        speaker: 'arachne',
        text: 'Clumsy wing-work. Tighten the upper looms.',
      },
    ],
    phase3: [
      {
        speaker: 'arachne',
        text: 'Enough courtesy. Pin him to the stone.',
      },
    ],
    firstDefeat: [
      {
        speaker: 'arachne',
        text: 'Just as stubborn as the old cartographer. Follow the warm draft, then. See if the furnaces are kinder.',
      },
      {
        speaker: 'barnaby',
        text: 'Buster did come this way. And the air beneath these webs is rising like a chimney.',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'Clear of the looms. Best move before she patches the ceiling.',
      },
      {
        speaker: 'arachne',
        text: 'Terrier fur in my crystal work. Dreadful guest.',
      },
    ],
  },
  boss_ignis: {
    introStoryId: 'boss_ignis_intro',
    defeatStoryId: 'boss_ignis_defeat',
    firstIntro: [
      {
        speaker: 'ignis',
        text: "A cloth-and-brass mail plane in my smelter. Either you're lost, hound, or you've got iron ribs.",
      },
      {
        speaker: 'barnaby',
        text: 'Bit of both, big fella. Looking for a way through the floor.',
      },
    ],
    repeatIntros: [
      {
        speaker: 'ignis',
        text: "Back to test the rivets, terrier? Let's see how your hull holds temper.",
      },
      {
        speaker: 'ignis',
        text: "Stoke the lower flue. The little dog's back for scrap.",
      },
    ],
    phase2: [
      {
        speaker: 'ignis',
        text: 'Tough little frame. Open the draft dampers.',
      },
    ],
    phase3: [
      {
        speaker: 'ignis',
        text: "Good steel bends before it breaks. Let's find your melting point.",
      },
    ],
    firstDefeat: [
      {
        speaker: 'ignis',
        text: "Hmph. Cooled my hearth fair and square. The velvet fool beneath the crust won't fight this clean, hound.",
      },
      {
        speaker: 'barnaby',
        text: "Appreciate the fair warning. Didn't expect a royal court under a smelter.",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'Bellows are quiet. Best brass in the mantle.',
      },
      {
        speaker: 'ignis',
        text: 'Take your salvage and clear my chimney.',
      },
    ],
  },
  boss_purrdition: {
    introStoryId: 'boss_purrdition_intro',
    defeatStoryId: 'boss_purrdition_defeat',
    firstIntro: [
      {
        speaker: 'purrdition',
        text: 'You tore through three empires to burst into my sanctum? Tell me you at least brought an invitation.',
      },
      {
        speaker: 'barnaby',
        text: 'My compass locked onto something down here. Wait, is that crown solid lodestone?',
      },
    ],
    repeatIntros: [
      {
        speaker: 'purrdition',
        text: 'An unannounced encore. Dim the braziers and strike the organ.',
      },
      {
        speaker: 'purrdition',
        text: 'The soot-stained hound returns to scuff my marble.',
      },
    ],
    phase2: [
      {
        speaker: 'purrdition',
        text: 'You chipped the sovereign filigree. Unforgivable.',
      },
    ],
    phase3: [
      {
        speaker: 'purrdition',
        text: 'My velvet! My lighting! Kneel before the Sanctum, ruffian!',
      },
    ],
    firstDefeat: [
      {
        speaker: 'purrdition',
        text: 'My crown... cracked in two! Take your wretched bearings and leave my sanctum in peace.',
      },
      {
        speaker: 'barnaby',
        text: "Hold on. The needle didn't swing north. It's pointing straight through the floor, and that floor's full of stars.",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'Curtain call. Compass still pulls straight down.',
      },
      {
        speaker: 'purrdition',
        text: 'Take the spoils and stay off the candelabras.',
      },
    ],
  },
  boss_nyx_void: {
    introStoryId: 'boss_nyx_void_intro',
    defeatStoryId: 'boss_nyx_void_defeat',
    firstIntro: [
      {
        speaker: 'barnaby',
        text: "Nyx? From the '28 Air-Mail Derby? You vanished six months before Uncle Buster's charts went missing.",
      },
      {
        speaker: 'nyx_void',
        text: 'Still flying out of formation, Barnaby. Someone had to map the Endless Dark properly, and I still owe you for my tail-fin.',
      },
      {
        speaker: 'barnaby',
        text: "You cut across my slipstream at the third pylon. And I wasn't expecting you to build a navy down here.",
      },
    ],
    repeatIntros: [
      {
        speaker: 'nyx_void',
        text: 'Back for another bearing check, Barnaby? My astrolabe is calibrated.',
      },
      {
        speaker: 'barnaby',
        text: 'Just passing through your meridian, Nyx. Try not to scratch the cowl.',
      },
    ],
    phase2: [
      {
        speaker: 'nyx_void',
        text: 'Still flying like a county barnstormer. Align the outer rings.',
      },
    ],
    phase3: [
      {
        speaker: 'nyx_void',
        text: 'Total Eclipse. Hold your line if you can, Barnaby.',
      },
    ],
    firstDefeat: [
      {
        speaker: 'nyx_void',
        text: 'Cracked my meridian ring again. Fine. Keep descending, hound. I will refit deeper below.',
      },
      {
        speaker: 'barnaby',
        text: "She's banking deeper into the stars. Whatever she's guarding down here, Buster found it first.",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'nyx_void',
        text: 'Clean flying. Ten fathoms deeper next time.',
      },
      {
        speaker: 'barnaby',
        text: "Astrolabe's down. Still can't believe she kept a grudge for four years.",
      },
    ],
  },
  boss_maw_leviathan: {
    introStoryId: 'boss_charybdis_intro',
    defeatStoryId: 'boss_charybdis_defeat',
    firstIntro: [
      {
        speaker: 'barnaby',
        text: "So that's what waits beneath the stars. A dreadnought grown out of the trench itself.",
      },
      {
        speaker: 'charybdis',
        text: 'Small brass spark. Everything loose in the sky sinks here.',
      },
    ],
    repeatIntros: [
      {
        speaker: 'charybdis',
        text: 'The little wing returns to the deep current.',
      },
      {
        speaker: 'barnaby',
        text: 'Easy, old leviathan. Just passing through the gullet.',
      },
    ],
    phase2: [
      {
        speaker: 'charybdis',
        text: 'The lantern wakes. The water closes.',
      },
    ],
    phase3: [
      {
        speaker: 'charybdis',
        text: 'Twin lamps. Deep jaw. Sink.',
      },
    ],
    firstDefeat: [
      {
        speaker: 'charybdis',
        text: 'Sharp teeth for so small a frame. Sink past my lantern, spark. Even I guard only the upper throat.',
      },
      {
        speaker: 'barnaby',
        text: "Wait. That glow below the trench isn't cold starlight. That's sunlight coming up from the bottom.",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: "Lantern's dark, hull's holding. Push deeper or haul the shards home?",
      },
      {
        speaker: 'charybdis',
        text: 'The current spares you. The deeper trench waits.',
      },
    ],
  },
  boss_solarius_light: {
    introStoryId: 'boss_solarius_light_intro',
    defeatStoryId: 'boss_solarius_light_defeat',
    firstIntro: [
      {
        speaker: 'solarius',
        text: 'A soot-streaked mail plane climbs through the inversion into the Spire. How wonderfully improbable.',
      },
      {
        speaker: 'barnaby',
        text: "Brass wings, stained glass, and Uncle Buster's compass finally pointing dead ahead. Mind telling me whose cathedral this is?",
      },
    ],
    repeatIntros: [
      {
        speaker: 'solarius',
        text: 'The choir bells announce your climb, little hound. Let us measure your trim against the Zenith.',
      },
      {
        speaker: 'barnaby',
        text: 'Fresh oil in the engine, Solarius. Ready for another choir rehearsal.',
      },
    ],
    phase2: [
      {
        speaker: 'solarius',
        text: 'Set the prisms. Let no shadow linger in the nave.',
      },
    ],
    phase3: [
      {
        speaker: 'solarius',
        text: 'Full zenith. Show the Spire how a mail hound flies.',
      },
    ],
    firstDefeat: [
      {
        speaker: 'solarius',
        text: "Remarkable stick-work. Your uncle's brass relay still sings at the highest Crown, pilot. Climb when you are ready.",
      },
      {
        speaker: 'barnaby',
        text: "Buster made it all the way up here. Alright. Let's tune the frame and climb for the top.",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'solarius',
        text: 'Your wings hold true in the glare. Higher Crowns await your daring.',
      },
      {
        speaker: 'barnaby',
        text: 'Bells are ringing and the seals are ours. Back to the bench, or straight up to the next Crown?',
      },
    ],
  },
  boss_vault_king: {
    introStoryId: 'boss_vault_king_intro',
    defeatStoryId: 'boss_vault_king_defeat',
    firstIntro: [
      {
        speaker: 'vault_king',
        text: 'An unlicensed terrier crossing the Imperial Sky-Treasury? Unacceptable. Open the bullion chutes.',
      },
      {
        speaker: 'barnaby',
        text: 'A flying bank vault with brass broadsides. Guess the Baron finally called the auditors.',
      },
    ],
    repeatIntros: [
      {
        speaker: 'vault_king',
        text: 'Your airspace arrears have compounded, hound. Time to liquidate.',
      },
      {
        speaker: 'barnaby',
        text: "Never met a strongbox that couldn't use a little ventilation.",
      },
    ],
    phase2: [
      {
        speaker: 'vault_king',
        text: 'Seal the vault doors. Bring the Treasury Dial to bear.',
      },
    ],
    phase3: [
      {
        speaker: 'vault_king',
        text: 'Full reserve release. Bury him in bullion.',
      },
    ],
    firstDefeat: [
      {
        speaker: 'vault_king',
        text: 'My spotless quarterly ledger... perforated by a mail plane.',
      },
      {
        speaker: 'barnaby',
        text: "Audit settled. That's enough brass to keep the hangar lit for a year.",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'vault_king',
        text: 'Audit adjourned. Stay out of the bullion lanes.',
      },
      {
        speaker: 'barnaby',
        text: "Vault door's sprung. Clean payday.",
      },
    ],
  },
  // Rook Calloway's Sable Lurcher: the "Calloway's Ante" duel (and his Stalker Hunt turn).
  boss_rook: {
    introStoryId: 'boss_rook_intro',
    defeatStoryId: 'boss_rook_defeat',
    firstIntro: [
      {
        speaker: 'rook_calloway',
        text: 'No crates this time, Barnaby. Just you, me and the table.',
      },
      {
        speaker: 'barnaby',
        text: "He's coming in off the edges. Watch the flanks.",
      },
    ],
    repeatIntros: [
      {
        speaker: 'rook_calloway',
        text: 'Deal me in, Barnaby. House rules, no refunds.',
      },
    ],
    phase2: [
      {
        speaker: 'rook_calloway',
        text: "Raising the stakes. Let's see you read this hand.",
      },
    ],
    phase3: [
      {
        speaker: 'rook_calloway',
        text: 'Last ante. Everything I have goes on the table.',
      },
    ],
    firstDefeat: [
      {
        speaker: 'rook_calloway',
        text: 'I fold. Straight hand, Barnaby. Straighter than Buster.',
      },
      {
        speaker: 'barnaby',
        text: 'Pot is ours. Somebody owes Odile a long story.',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'rook_calloway',
        text: 'Fold. Same as last time.',
      },
    ],
  },
};

const ROMAN_FORMS = ['', 'I', 'II', 'III', 'IV', 'V'] as const;

export function getBossIntroStoryId(bossKind: ActBossKind): string {
  return BOSS_SCRIPTS[bossKind].introStoryId;
}

export function hasSeenBossFirstIntro(
  bossKind: ActBossKind,
  seenChatterIds: ReadonlyArray<string>
): boolean {
  return seenChatterIds.includes(BOSS_SCRIPTS[bossKind].introStoryId);
}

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
    const formExchanges: Record<number, RadioLine[]> = {
      2: [
        {
          speaker: 'nyx_void',
          text: "Form Two, Barnaby. New meridian rings, tighter gravity trim. Let's see if you learned to fly level.",
        },
      ],
      3: [
        {
          speaker: 'nyx_void',
          text: "Still chasing Buster's needle? You have no idea what sits beneath Depth Fifty.",
        },
      ],
      4: [
        {
          speaker: 'nyx_void',
          text: 'Form Four. Eclipse refits and rift-drives. Turn back while you still have wings, old rival.',
        },
      ],
      5: [
        {
          speaker: 'nyx_void',
          text: "Eclipse Ascendant. Every derelict fleet in the dark answers my helm. Let's settle the '28 Derby here.",
        },
        {
          speaker: 'barnaby',
          text: 'All this hardware over a silver cup, Nyx. Alright, show me Form Five.',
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
            text: 'Form Five... grounded by a mail plane. The trench below is yours, Barnaby. Mind the lanterns.',
          },
          {
            speaker: 'barnaby',
            text: "Depth Fifty clear. Keep the silver cup, Nyx. I've got a trench to cross.",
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
  Record<ActBossKind, Record<string, { first: string }>>
> = {
  boss_zeppelin: {
    imperial_yarn_ball: {
      first: 'Clear the deck. Release the Imperial Sphere.',
    },
  },
  boss_arachne: {
    silk_loom_trap: {
      first: 'Hold still. Let me take your measure.',
    },
    brood_hatch: {
      first: 'Wake up, little ones. Clip his rudder.',
    },
  },
  boss_ignis: {
    crucible_slam: {
      first: 'Clear the gantry. Crucible drop!',
    },
    tectonic_caldera: {
      first: "Floor's splitting. Keep your wings high.",
    },
  },
  boss_purrdition: {
    crimson_lightning: {
      first: 'Strike the choir-coils. Burn him from the nave.',
    },
    bone_cage_smash: {
      first: 'Nowhere to bank. Sovereign sentence!',
    },
  },
  boss_nyx_void: {
    void_wells: {
      first: 'Pulling you off bearing.',
    },
    astrolabe_beams: {
      first: 'Meridians locked. Sweep the deck.',
    },
    rift_step: {
      first: 'Behind your rudder, Barnaby.',
    },
    lunar_cleave: {
      first: 'No hiding on the margins.',
    },
  },
  boss_maw_leviathan: {
    lantern_ring_gate: {
      first: 'Follow the lamp.',
    },
    jaw_snap_barrage: {
      first: 'The trench closes.',
    },
  },
  boss_solarius_light: {
    prism_relays: {
      first: 'Align the glass.',
    },
    pendulum_curtain: {
      first: 'Keep time with the choir.',
    },
    halo_ricochet: {
      first: 'Light returns from every wall.',
    },
  },
  boss_vault_king: {
    coin_cascade: {
      first: 'Release the mint.',
    },
    vault_lockbox: {
      first: 'Collateral seized.',
    },
    treasury_dial: {
      first: 'Balance the books.',
    },
  },
};

export function getBossSpecialAttackChatter(
  bossKind: ActBossKind,
  attackId: string,
  castIndex = 0
): RadioTransmission | null {
  // Only call out each signature boss attack on its first cast per encounter to avoid mid-fight spam.
  if (castIndex > 0) return null;
  const spec = BOSS_SPECIAL_ATTACK_LINES[bossKind]?.[attackId];
  if (!spec) return null;
  return {
    id: `${bossKind}_${attackId}_${castIndex}_${Date.now()}`,
    priority: 'event',
    lines: [
      {
        speaker: BOSS_KIND_TO_SPEAKER[bossKind],
        text: spec.first,
        durationSec: 2.6,
      },
    ],
  };
}

// ==================== GILDED BARON IN-FLIGHT & BAZAAR CHATTER ====================

const BARON_FLIGHT_LINES = {
  arrivalFirst: [
    {
      speaker: 'gilded_baron' as const,
      text: 'Clear the lane, sky-rabble. Off-manifest freight coming through.',
    },
    {
      speaker: 'barnaby' as const,
      text: "That's the Gilded Baron's barge. Give his hull a polite tap and he'll drop anchor to trade.",
    },
  ],
  arrivalRepeat: [
    {
      speaker: 'gilded_baron' as const,
      text: 'Luxury cargo in transit. Keep your propwash off my velvet.',
    },
    {
      speaker: 'barnaby' as const,
      text: "Baron's barge ahead. Let's see what he's smuggling today.",
    },
  ],
  cracked: [
    {
      speaker: 'gilded_baron' as const,
      text: 'Watch the gold leaf! Fine, dock alongside and bring your Scrip, you menace.',
    },
    {
      speaker: 'gilded_baron' as const,
      text: 'My upholstery! Alright, hatch is open. Strictly cash on the barrel.',
    },
  ],
  escaped: [
    {
      speaker: 'gilded_baron' as const,
      text: 'Too slow for premium commerce, hound. Catch me on the next wind.',
    },
    {
      speaker: 'gilded_baron' as const,
      text: 'Not a dent in the brocade. Better luck next sortie.',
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
    'You dent my hull, I empty your pouch. Honest trade.',
    'Fresh freight from down the shaft. No receipts, no questions.',
    'Step aboard, pilot. Everything on the rack fell off a very respectable dirigible.',
  ],
  buy: [
    'Fine choice. No warranties, and aim it away from my awnings.',
    'Pleasure doing quiet business with you, Barnaby.',
    'Sold. Do try to turn my competitors into salvage.',
  ],
  buy_special: [
    'Deep-stratum import. Keep it wrapped till we clear the toll lanes.',
    'Sharp eye, hound. Took three bribes to haul that piece upstairs.',
  ],
  restock: [
    'Unlatching the false floorboards. Fresh stock.',
    'Pulling the back-room crates. Prices adjusted for hazard.',
  ],
  salvage: [
    'Good brass under that soot. Straight into the smelter.',
    "Keep bringing me clutter. One dog's bent rivets are my winter coat.",
  ],
  broke: [
    'Short on Scrip, pilot. Melt down some spares if you want the good shelf.',
    'No tabs for terriers. Cash on the barrel, or back to the clouds.',
  ],
};

export function pickBazaarSpeechLine(
  event: BazaarSpeechEvent,
  previousLine?: string
): string {
  return pickRandom(BAZAAR_SPEECH_POOLS[event], previousLine);
}

/**
 * Diegetic dockside rumor shown beneath the Gilded Baron's Bazaar banner,
 * foreshadowing the next stratum or endgame threat.
 */
export function getBazaarRumorLine(actNumber: number, areaLevel: number): string {
  if (areaLevel >= 71) {
    return 'Sailors say the Choir bells at the Zenith still chime an old Elm Street mail-call.';
  }
  if (actNumber >= 5 || areaLevel >= 41) {
    return "Keep your lamps low past Depth Fifty. Even my fastest smuggling barges don't anchor near Charybdis.";
  }
  if (actNumber === 4) {
    return 'A white-masked Sphynx ace has been buying every scrap astrolabe from here to Depth Twenty.';
  }
  if (actNumber === 3) {
    return "Purr-dition's courtiers haven't slept in days. Say the Sanctum floor is humming like a tuning fork.";
  }
  if (actNumber === 2) {
    return 'Ignis doubled his smelter shifts. Something below the mantle is ordering brass plate by the ton.';
  }
  return "Arachne's weavers pulled two Armada mail-runners off the quartz ceiling this week.";
}

// ==================== EXCEPTIONAL DROP CHATTER (MAX 1/STAGE + CHANCE) ====================

const EXCEPTIONAL_DROP_QUIPS: Record<ExceptionalDropReason, ReadonlyArray<string>> = {
  chase: [
    "Now that's contraband brass. Shouldn't even be floating in this stratum.",
    'Heavy-grade salvage! Somebody downstairs is going to miss this.',
    "Clean haul. That metal's way ahead of this airspace.",
  ],
  ace: [
    'Ace-grade machining. Barely a scratch on the casing.',
    "Prime brass. Uncle Buster would've framed that piece.",
    "That's workshop-grade hardware. Straight to the bench.",
  ],
  weapon: [
    "Fresh airframe mount. Let's see what we can bolt onto it.",
    'Clean nose-rig. Better balance than the old barrel.',
    'New chassis. Time to rewire the firing order.',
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
          durationSec: 4.0,
        },
      ],
    },
    markSeenId: guaranteedFirst ? firstDropStoryId : undefined,
  };
}

// ==================== ENDGAME BOUNTY DISPATCH CHATTER ====================

/**
 * In-flight callout when a warrant drops mid-sortie (≤ 12 words + a stage code).
 * The full Warrant Dossier waits for the Campaign Map (dossiers are never in-combat text).
 */
export function getWarrantFoundChatter(
  stageCode: string,
  factionId?: FactionId,
  markName?: string
): RadioTransmission {
  const issuer = factionId ? FACTIONS[factionId].shortName : 'the Post';
  const text = markName
    ? `Writ from ${issuer}. The ${markName}, seen over ${stageCode}.`
    : `Fresh writ from ${issuer}, stamped over ${stageCode}.`;
  return {
    id: `warrant_found_${Date.now()}`,
    priority: 'event',
    lines: [
      {
        speaker: 'barnaby',
        text,
        durationSec: 4.2,
      },
    ],
  };
}

/**
 * A warrant tube caught mid-flight is now a Sealed Writ (Phase 2): no issuer yet, it is
 * opened on the Warrant Board. `overflow` when the writ case is full and it paid out instead.
 */
export function getSealedWritFoundChatter(overflow = false): RadioTransmission {
  return {
    id: `sealed_writ_found_${Date.now()}`,
    priority: 'event',
    lines: [
      {
        speaker: 'barnaby',
        text: overflow
          ? 'Writ case is full. The Post pays out instead.'
          : "Sealed writ in the Post's wax. I'll open it once landed.",
        durationSec: 4.2,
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
        text: "Two flagships on the horizon. Twin-Crown warrant wasn't bluffing.",
        durationSec: 4.0,
      },
    ],
  };
}

// ==================== ROOK CALLOWAY (BOUNTY RIVAL) ====================

/**
 * Phase 1 tracked Rook's encounters on `seenChatterIds` (`rook_encounter_1..6`). Since
 * save v5 the source of truth is `warrantBoard.rival` (seeded from these markers by the
 * v4→v5 migration); callers pass it as `priorEncounters`. The markers are still written.
 */
export const ROOK_ENCOUNTER_ID_PREFIX = 'rook_encounter_';
/** Counting stops here: tier C starts at 6 and nothing in Phase 1 needs more. */
export const ROOK_ENCOUNTER_TRACK_CAP = 6;
export const ROOK_FIRST_SIGHTING_ID = 'bounty_rival_first_sighting';

export type RookTier = 'A' | 'B' | 'C' | 'post_arc';
export type RookEvent = 'arrival' | 'snatched' | 'defeated' | 'escaped';

export function getRookEncounterCount(seenChatterIds: ReadonlyArray<string>): number {
  let count = 0;
  for (let n = 1; n <= ROOK_ENCOUNTER_TRACK_CAP; n += 1) {
    if (seenChatterIds.includes(`${ROOK_ENCOUNTER_ID_PREFIX}${n}`)) count = n;
  }
  return count;
}

/** Tier A: encounters 1–2 · B: 3–5 · C: 6+ · post-arc once Rook's Case File is done (Phase 5). */
export function getRookTier(encounterCount: number, arcComplete = false): RookTier {
  if (arcComplete) return 'post_arc';
  if (encounterCount >= 6) return 'C';
  if (encounterCount >= 3) return 'B';
  return 'A';
}

/**
 * Rook's lines (all ≤ 12 words, betting diction, never "loot"/"escrow").
 * `arrival` pools for tier A are used from the second encounter on; the very first
 * sighting uses `ROOK_FIRST_SIGHTING_LINES`.
 */
export const ROOK_LINES: Record<RookTier, Record<RookEvent, readonly string[]>> = {
  A: {
    arrival: [
      'Barnaby, is it? Heard your name on the Post wire. Ante up.',
      'Same table as last time, hound. I like my odds.',
      'Evening again. Deal me in, I feel lucky.',
    ],
    snatched: [
      'One crate to the house. Thanks for the deal.',
      "Finders keepers. That's the whole rulebook down here.",
      'Too slow on the draw, hound.',
    ],
    defeated: [
      'All right, I fold. You play a straighter hand than I figured.',
      'Fold. Keep your crates, hound. This round.',
    ],
    escaped: [
      'House wins tonight. See you at the next table.',
      'Cashing out, hound. Count your crates.',
    ],
  },
  B: {
    arrival: [
      'Buster signed my licence. Then he tore it up. Your turn.',
      'Flying his plane, wearing his number. Know what he did to me?',
      'Old Buster ran me off the rolls. I am collecting the debt.',
    ],
    snatched: [
      "That one's interest on Buster's debt.",
      'Another crate for the Sable. Buster owes me plenty.',
    ],
    defeated: [
      'Fine. You fly cleaner than he ever did. Almost.',
      "Fold again. Ask Buster's old desk why they struck me off.",
    ],
    escaped: [
      'Buster never caught me either. Runs in the family.',
      'Cashing out. Same time next writ, hound.',
    ],
  },
  C: {
    arrival: [
      'Usual bet, Barnaby? Loser buys the fuel.',
      'A round of fuel says I clear two crates before you notice.',
      'Evening, Barnaby. Same table, same stakes, better odds for me.',
    ],
    snatched: [
      'Point to the house. Keep up, Barnaby.',
      "That's one. You're slipping.",
    ],
    defeated: [
      "Good hand, Barnaby. The fuel's on me.",
      "I fold. Don't tell the Post it was this easy.",
    ],
    escaped: [
      'House takes this one. Pay up next time.',
      'Out of here. Same bet next run, Barnaby.',
    ],
  },
  post_arc: {
    arrival: [
      'Friendly game, Barnaby. No hard feelings either way.',
      'Just here for the sport. Mostly.',
      'Racing you to the crates. Fair and square this time.',
    ],
    snatched: ["Old habit. I'll leave you a tip somewhere."],
    defeated: ['Fair fold. Tell Odile I said hello.'],
    escaped: ['Off to the next table. Good hunting, Barnaby.'],
  },
};

/**
 * Rook's endgame arrivals (§8.5, Phase 4): tier C and post-arc each get 2 lines per pillar,
 * used when he turns up on a Final Maw or Eternal Light contract. Same rules as `ROOK_LINES`.
 */
export const ROOK_PILLAR_ARRIVAL_LINES: Record<
  'C' | 'post_arc',
  Record<Exclude<BountyPillar, 'dark'>, readonly string[]>
> = {
  C: {
    maw: [
      'Down in the trench, Barnaby? Loser buys the deep-water fuel.',
      'Even the Maw deals cards. Same bet as always.',
    ],
    light: [
      'Gold windows and good odds. Usual bet, Barnaby?',
      'Racing you up the Spire. Loser polishes the glass.',
    ],
  },
  post_arc: {
    maw: [
      'Friendly game in the deep, Barnaby. Mind the jaws.',
      'Just here for the sport. The trench is lovely tonight.',
    ],
    light: [
      'Friendly race to the bell tower, Barnaby.',
      'Sporting crowd up here. Mind the glare.',
    ],
  },
};

/**
 * Rook's Tips (§5.3a, Phase 5): after his arc, every 5th writ gets an extra offer that Rook
 * points Barnaby to over the radio. Calm-space lines (Warrant Board), so they may run a little
 * longer than in-flight callouts. `{faction}` = issuer short name, `{mark}` = bare hull name.
 */
export const ROOK_TIP_LINES: readonly string[] = [
  "Heard {faction} is paying well for the {mark}. Don't say I never folded for you.",
  'A tip, Barnaby. {faction} has a writ out on the {mark}. You owe me a fuel.',
  'Word at the tables: {faction} wants the {mark} brought down. Consider us square.',
  'Pinned a little something to your board. The {mark}, courtesy of {faction}.',
];

export function getRookTipChatter(
  factionShortName: string,
  markName: string | undefined,
  rng: () => number = Math.random
): RadioTransmission {
  const raw = ROOK_TIP_LINES[Math.min(ROOK_TIP_LINES.length - 1, Math.floor(rng() * ROOK_TIP_LINES.length))];
  const text = raw
    .split('{faction}')
    .join(factionShortName)
    .split('{mark}')
    .join(markName ?? 'hull')
    .replace(/^the /, 'The ')
    .replace(/\. the /g, '. The ');
  return {
    id: `rook_tip_${Date.now()}`,
    priority: 'event',
    lines: [rookLine(text, 'smug')],
  };
}

/** First-ever sighting: Rook introduces himself, Barnaby reads the threat. */
export const ROOK_FIRST_SIGHTING_LINES: readonly RadioLine[] = [
  {
    speaker: 'rook_calloway',
    text: "Evening, hound. Rook Calloway, Sable Lurcher. I'll be taking those crates.",
    durationSec: 4.4,
  },
  {
    speaker: 'barnaby',
    mood: 'alert',
    text: "Black racer on the flank. He's diving for the strongbox drops.",
    durationSec: 4.0,
  },
];

function rookLine(text: string, mood?: PortraitMood): RadioLine {
  return { speaker: 'rook_calloway', text, durationSec: 3.8, mood };
}

export function getRookRecoveredLine(stolenCount: number): RadioLine {
  return {
    speaker: 'barnaby',
    mood: 'proud',
    text: `Rook's down. All ${stolenCount} crate${stolenCount === 1 ? '' : 's'} back, plus his share.`,
    durationSec: 4.0,
  };
}

export function getRookGotAwayLine(stolenCount: number): RadioLine {
  return {
    speaker: 'barnaby',
    mood: 'alert',
    text: `Rook got clear with ${stolenCount} of our crate${stolenCount === 1 ? '' : 's'}. Next time.`,
    durationSec: 4.0,
  };
}

/**
 * Radio chatter for the `bounty_rival` mutator, now Rook Calloway.
 * `markSeenIds` must be passed to `markChatterSeen`: arrival records the encounter.
 */
export function getBountyRivalChatter(
  event: RookEvent,
  stolenCount: number,
  seenChatterIds: ReadonlyArray<string>,
  options: {
    arcComplete?: boolean;
    rng?: () => number;
    /**
     * Encounters recorded before this event (`warrantBoard.rival.encounters`, Phase 2).
     * Overrides the Phase 1 `seenChatterIds` markers when given.
     */
    priorEncounters?: number;
    /** Contract pillar: tier C / post-arc arrivals use `ROOK_PILLAR_ARRIVAL_LINES` in the endgame. */
    pillar?: BountyPillar;
  } = {}
): { transmission: RadioTransmission; markSeenIds?: string[] } {
  const rng = options.rng ?? Math.random;
  const pick = <T,>(pool: readonly T[]): T => pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  const priorEncounters =
    typeof options.priorEncounters === 'number'
      ? Math.max(0, Math.floor(options.priorEncounters))
      : getRookEncounterCount(seenChatterIds);

  if (event === 'arrival') {
    const encounter = priorEncounters + 1;
    const markSeenIds: string[] = [];
    if (encounter <= ROOK_ENCOUNTER_TRACK_CAP) {
      markSeenIds.push(`${ROOK_ENCOUNTER_ID_PREFIX}${encounter}`);
    }
    if (priorEncounters === 0) {
      if (!seenChatterIds.includes(ROOK_FIRST_SIGHTING_ID)) markSeenIds.push(ROOK_FIRST_SIGHTING_ID);
      return {
        transmission: {
          id: `${ROOK_FIRST_SIGHTING_ID}_first`,
          priority: 'event',
          lines: [...ROOK_FIRST_SIGHTING_LINES],
        },
        markSeenIds,
      };
    }
    const tier = getRookTier(encounter, options.arcComplete);
    const pillarPool =
      options.pillar && options.pillar !== 'dark' && (tier === 'C' || tier === 'post_arc')
        ? ROOK_PILLAR_ARRIVAL_LINES[tier][options.pillar]
        : null;
    return {
      transmission: {
        id: `bounty_rival_arrival_${Date.now()}`,
        priority: 'event',
        lines: [rookLine(pick(pillarPool ?? ROOK_LINES[tier].arrival), 'smug')],
      },
      markSeenIds: markSeenIds.length > 0 ? markSeenIds : undefined,
    };
  }

  const tier = getRookTier(Math.max(1, priorEncounters), options.arcComplete);
  if (event === 'snatched') {
    return {
      transmission: {
        id: `bounty_rival_snatched_${Date.now()}`,
        priority: 'event',
        lines: [rookLine(pick(ROOK_LINES[tier].snatched), 'smug')],
      },
    };
  }
  if (event === 'defeated') {
    const lines: RadioLine[] = [rookLine(pick(ROOK_LINES[tier].defeated), 'alert')];
    if (stolenCount > 0) lines.push(getRookRecoveredLine(stolenCount));
    return {
      transmission: {
        id: `bounty_rival_defeated_${Date.now()}`,
        priority: 'event',
        lines,
      },
    };
  }
  const lines: RadioLine[] = [rookLine(pick(ROOK_LINES[tier].escaped), 'smug')];
  if (stolenCount > 0) lines.push(getRookGotAwayLine(stolenCount));
  return {
    transmission: {
      id: `bounty_rival_escaped_${Date.now()}`,
      priority: 'event',
      lines,
    },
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
            text: 'Past Depth Fifty, straight into the Maw. Nothing down here but raw abyssal shards and whatever answers every fifth fathom.',
          },
          {
            speaker: 'barnaby',
            text: "Buster's needle is pulling hard at a faint golden seam beneath the trench. Let's find the bottom.",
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
              ? `Drop-Winch clear. Straight into M-${startDepth}.`
              : 'Into the Maw. Two crisp sweeps a fathom, Charybdis on the fifth.',
          durationSec: 3.8,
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
          text: "The trench just turned inside out. Look down. That's not void, that's daylight pouring up from the other side.",
        },
        {
          speaker: 'barnaby',
          text: "The Eternal Light. Buster's compass isn't wobbling anymore. It's pointing straight up that spire.",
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
            text: 'Straight through the abyss and out into a golden sky-cathedral. Uncle Buster really never did anything halfway.',
          },
          {
            speaker: 'barnaby',
            text: "Stained glass, brass chimes, and a long climb to the Zenith. Let's see who runs the bells.",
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
              ? `Spire Zenith, Crown ${crownRoman}. Solarius is waiting in the bells.`
              : stageNum === 5
                ? `Mid-Spire, Crown ${crownRoman}. Solar Herald ahead.`
                : `Climbing L-${stageNum}, Crown ${crownRoman}. Watch the glass lanes.`,
          durationSec: 3.8,
        },
      ],
    },
  };
}

// ==================== POST-SORTIE FLIGHT-LOG STAMPS ====================

export interface SortieFlightLogStampParams {
  outcome: 'victory' | 'defeat';
  isBossStage?: boolean;
  bountyCleared?: boolean;
  /** Bounty runs: the issuing faction and Named Mark, for the faction stamp (§4.2). */
  bountyFactionId?: FactionId;
  bountyMarkName?: string;
  isMaw?: boolean;
  mawDepth?: number;
  isEternalLight?: boolean;
  lightCrown?: number;
  hullRemainingRatio?: number;
}

/**
 * Single crisp diegetic Flight-Log stamp for post-sortie debrief headers.
 */
export function getSortieFlightLogStamp(
  params: SortieFlightLogStampParams
): string {
  if (params.isEternalLight) {
    const roman = ROMAN_FORMS[params.lightCrown ?? 1] ?? 'I';
    if (params.outcome === 'victory') {
      return `LOGGED: Choir bells answered on Crown ${roman}. Zenith bearing locked.`;
    }
    return `LOGGED: Glare drove us off Crown ${roman}. Wings steady, ready to climb again.`;
  }

  if (params.isMaw) {
    const depth = Math.max(1, params.mawDepth ?? 1);
    if (params.outcome === 'victory') {
      return `LOGGED: Winch hauled clean from M-${depth}. Shards stowed dry.`;
    }
    return `LOGGED: Pulled clear of M-${depth}. Hull scorched, banked shards intact.`;
  }

  if (params.bountyFactionId) {
    return getFactionFlightLogStamp(
      params.bountyFactionId,
      params.bountyMarkName,
      params.outcome === 'victory' && Boolean(params.bountyCleared)
    );
  }

  if (params.outcome === 'defeat') {
    return 'LOGGED: Towed back to the bench. Frame bent, pride mostly intact.';
  }

  if (params.bountyCleared) {
    return 'LOGGED: Warrant closed. Strongbox unsealed without incident.';
  }

  if (
    typeof params.hullRemainingRatio === 'number' &&
    params.hullRemainingRatio < 0.15
  ) {
    return 'LOGGED: Returned on three struts and a prayer. Engine still warm.';
  }

  if (params.isBossStage) {
    return 'LOGGED: Flagship grounded. Compass bearing holds downward.';
  }

  return 'LOGGED: Sector clear. Oil pressure steady, compass still pulling down.';
}

// ==================== ONBOARDING RADIO TRANSMISSIONS ====================

export function buildOnHitAutoEquipTransmission(): RadioTransmission {
  return {
    id: `onboard_on_hit_auto_equip_${Date.now()}`,
    priority: 'story',
    bypassHold: true,
    lines: [
      {
        speaker: 'barnaby',
        text: STAGE_ONE_COMBAT_COPY.onHitAutoEquipRadio,
        durationSec: 4.4,
        mood: 'proud',
      },
    ],
  };
}

export function buildShieldCubePickupTransmission(): RadioTransmission {
  return {
    id: `onboard_shield_cube_pickup_${Date.now()}`,
    priority: 'event',
    bypassHold: true,
    lines: [
      {
        speaker: 'barnaby',
        text: DEFENSE_STAGE_COPY.pickupRadio,
        durationSec: 4.0,
        mood: 'talking',
      },
    ],
  };
}

export function buildArmorFirstSightTransmission(): RadioTransmission {
  return {
    id: `onboard_armor_first_sight_${Date.now()}`,
    priority: 'event',
    bypassHold: true,
    lines: [
      {
        speaker: 'barnaby',
        text: ARMOR_TUTORIAL_COPY.radioLine,
        durationSec: 4.2,
        mood: 'alert',
      },
    ],
  };
}
