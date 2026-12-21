/**
 * Player-facing Hangar glossary.
 *
 * Short, plain-language definitions for the jargon that appears on the Hangar
 * bench, weapon shelf, and supply crates. Rendered through the shared
 * `<Term id="...">` component (src/components/Term.tsx) as an accessible
 * hover / focus / tap popover. Keep every entry to one or two short sentences
 * and avoid exposing raw tuning numbers (DESIGN_BIBLE §3.4 dev/player split).
 */

export type GlossaryTermId =
  | 'ilvl'
  | 'payload'
  | 'trigger_depth'
  | 'rarity'
  | 'build_rating'
  | 'cast_order'
  | 'socket_key'
  | 'riveted'
  | 'projectile'
  | 'modifier'
  | 'multicast'
  | 'trigger'
  | 'mark'
  | 'writ'
  | 'standing'
  | 'strongbox'
  | 'forge_tool'
  | 'masterwork'
  | 'case_file'
  | 'void_decay'
  | 'armor_shell'
  | 'armor_broken'
  | 'forked_frame'
  | 'lane';

export interface GlossaryEntry {
  /** Short heading shown in bold at the top of the popover. */
  title: string;
  /** One or two plain sentences. */
  body: string;
}

export const HANGAR_GLOSSARY: Record<GlossaryTermId, GlossaryEntry> = {
  ilvl: {
    title: 'iLvl · Item Level',
    body: 'How strong a piece of gear is. Deeper stages drop higher iLvl gear; "Lv" on a socket is the same number.',
  },
  payload: {
    title: 'Payload',
    body: 'The projectile a Trigger launches. "2.00× Payload" means that launched shot hits twice as hard as normal.',
  },
  trigger_depth: {
    title: 'Trigger 1 / 2 / 3',
    body: "This slot is part of what a Trigger launches, not the gun's direct fire. Trigger 2 means it is launched by a shot that was itself triggered; chains stop at 3.",
  },
  rarity: {
    title: 'Rarity',
    body: 'Std (Standard) → Brass → Ace → Warden → Legend. Rarer gear rolls more and stronger bonuses.',
  },
  build_rating: {
    title: 'Build Rating',
    body: 'Compares your weapon\'s damage against what this Act\'s waves and boss demand. D is underpowered, B is ready, S+ is overkill.',
  },
  cast_order: {
    title: 'Firing Order',
    body: 'The gun reads sockets from left (the breech) to right. Modifiers boost the next projectile; Triggers launch whatever comes right after them.',
  },
  socket_key: {
    title: 'Reading the Sockets',
    body: 'The number is the firing order. "Lv" is item level. A "Trigger 1" tag means that shot is launched by a Trigger. Amber "Needs shot" means the slot does nothing yet.',
  },
  riveted: {
    title: 'Riveted',
    body: 'Permanently bolted into this weapon. It cannot be moved or removed.',
  },
  projectile: {
    title: 'Projectile',
    body: 'The actual shot your gun fires. Every chain needs at least one.',
  },
  modifier: {
    title: 'Modifier',
    body: 'Boosts the next projectile to its right (more damage, pierce, speed and so on).',
  },
  multicast: {
    title: 'Multicast',
    body: 'Makes the next projectile fire several copies at once, usually at a little less damage each.',
  },
  trigger: {
    title: 'Trigger',
    body: 'When the shot before it hits (or kills, crits, fades...), it launches the projectile placed after it.',
  },
  mark: {
    title: 'Mark',
    body: 'The named hull a Bounty contract is written against. The name is flavor only; the fight is the same.',
  },
  writ: {
    title: 'Sealed Writ',
    body: 'A warrant waiting to be opened on the Warrant Board. Unseal it to see 3 contracts from different issuers, then accept one. You can hold up to 5.',
  },
  standing: {
    title: 'Standing',
    body: "How much an issuer trusts you. Clearing their contracts raises it (it never goes down) and each rank unlocks perks, like a counter service or extra advertised tools.",
  },
  strongbox: {
    title: 'Strongbox',
    body: 'Everything you pick up during a Bounty is held in the strongbox. Clear the run to keep it all, plus the advertised tools; fail or retreat and it is lost.',
  },
  forge_tool: {
    title: 'Forge Tool',
    body: 'A single-use workshop tool (Temper Flux, Calibrator, Graft Torch and friends) spent in the Forge to improve gear. Earned from Bounties; spare ones trade at the Swap Table.',
  },
  masterwork: {
    title: 'Masterwork',
    body: "Buster's Winghound Seal stamped into a finished Sky Warden piece: one chosen affix (or weapon base stat) is strengthened for good. One per item.",
  },
  case_file: {
    title: 'Case File',
    body: "An issuer's personal story, posted free on the Warrant Board as you earn Standing. Three authored contracts; the last one recovers a page of Buster's Forge Notes. Failing one never loses it.",
  },
  void_decay: {
    title: 'Void-Decay',
    body: 'Endless Dark penalty when a module trails Area Level: -10% at 10 behind, -25% at 15, -40% at 20, and -60% at 30.',
  },
  armor_shell: {
    title: 'Armor Shell',
    body: 'Silver plating that halves incoming damage until broken. Piercing shots and Armor Shred crack it faster.',
  },
  armor_broken: {
    title: 'Armor Broken',
    body: 'A 4-second stun window after shattering an Armor Shell — the target takes +35% damage.',
  },
  forked_frame: {
    title: 'Forked Frame',
    body: 'A branching chassis with a shared stem feeding 2 or 3 parallel lanes. Place a Trigger in the last stem socket to fire every lane at once; otherwise the lanes fire in sequence.',
  },
  lane: {
    title: 'Lane',
    body: 'One branch of a Forked Frame. Each lane fires its own payload chain from the split Trigger, and modifiers between the stem shot and split Trigger feed every lane.',
  },
};

/** Tokens inside formatted stat strings that should be auto-linked to the glossary. */
export const GLOSSARY_INLINE_TOKENS: Array<{ token: string; id: GlossaryTermId }> = [
  { token: 'Armor Broken', id: 'armor_broken' },
  { token: 'Armor Shell', id: 'armor_shell' },
  { token: 'Void-Decay', id: 'void_decay' },
  { token: 'Payload', id: 'payload' },
];
