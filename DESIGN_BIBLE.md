# WINGHOUND — Official Design Bible

> **Status**: Canonical Living Document  
> **Game Balance Version**: `1.18.2` (`2026-12-22`)  
> **Balance Testing Skill**: `skills/winghound-balance-testing/SKILL.md`  
> **Enemy Design Skill**: `skills/winghound-enemy-design/SKILL.md`  
> **Boss Design Skill**: `skills/winghound-boss-design/SKILL.md`  
> **Mechanical Decision Log**: `docs/decisions/README.md`  
> **Development Backlog**: `BACKLOG.md`  
> **Scope**: Single authoritative reference for *Winghound*'s design philosophy, art direction, combat readability, mechanical rules, balance governance, extension architecture, and long-term direction. Every new sprite, cat breed, projectile, modifier, trigger, relic, Sky Event, or campaign arc **must** adhere to these pillars.

### Table of Contents

**Part I · North Star & Design Philosophy**
1. [Core Design Pillars](#1-core-design-pillars)

**Part II · Visual Identity, Roster & Combat Feel**
2. [Critters First, Art Direction & Color Grammar (60–30–10)](#2-critters-first-art-direction--color-grammar-603010)
3. [Visual Clarity, Telegraphing & Combat Feel](#3-visual-clarity-telegraphing--combat-feel)
4. [Canonical Roster, Sprite Pipeline & Asset Quality Register](#4-canonical-roster--technical-sprite-pipeline)

**Part III · Current Systems & Mechanical Rules**
5. [Ordnance Chain Architecture, Cadence & Overcharge](#5-ordnance-chain-architecture-cadence--overcharge)
6. [Airframe Defense Architecture (Path of Exile-Inspired)](#6-airframe-defense-architecture-path-of-exile-inspired)
7. [Boss-Tier Levels, Item Levels & Tightened Loot Economy](#7-boss-tier-levels-item-levels--tightened-loot-economy)
8. [Sky Events (Wave Modifiers) Design Rules](#8-sky-events-wave-modifiers-design-rules)

**Part IV · Governance, Extensibility & Future Vision**
9. [New-Content Fitness Gate (Balance & Weird-Interaction Checklist)](#9-new-content-fitness-gate-balance--weird-interaction-checklist)
10. [Pluggable Architecture & Extension Seams](#10-pluggable-architecture--extension-seams)
11. [Future Vision: Story Arcs, Meta-Progression & Endgame iLvl](#11-future-vision-story-arcs-meta-progression--endgame-ilvl)

---

# Part I · North Star & Design Philosophy

## 1. Core Design Pillars

Every decision in *Winghound*—from art silhouettes to loot curves and balance guardrails—serves five non-negotiable pillars:

### 1.1 "Critters First, Craft Second" (Cats Over Planes)
*Winghound* is **not** a generic airplane shooter with animal names slapped on. It is a **storybook aerial dogfight** where expressive dogs and cats are the literal silhouettes flying through the sky, with 1930s canvas wings and brass harnesses buckled onto them. See [Section 2](#2-critters-first-art-direction--color-grammar-603010) and [Section 4](#4-canonical-roster--technical-sprite-pipeline) for the concrete visual and breed rules.

### 1.2 Combinatory Theorycrafting & "Controlled Game-Breaking"
The ordered weapon-slot chain (combining chassis, locked innate modules, projectiles, modifiers, multicasts, and nested triggers) is the **meat of the game**.
- **Balance is paramount, and so is joy**: Guardrails exist to stop boring single-button dominance, dead/useless modules, and 60fps meltdowns—*never* to sand off clever, explosive combinations.
- **Break the game a little**: Players should regularly discover wild cascades (ricocheting sawtooth blades triggering arc chains, proximity flak blanketing formations, Overcharged emerald barrages) that feel genuinely unfair when assembled well.
- **Systemic guardrails over blunt nerfs**: Prefer mechanical limiters that preserve fantasy while keeping encounters intact—such as Overcharge Compression for projectile-spam performance, dampened Napalm overlap caps (`1.45×`) so AoE specialists clear swarms without deleting bosses, and trigger cast-time drag on heavy payloads.

### 1.3 Intentional Grind, Gear-Up Curve & Fair Progression Walls
Grind and active gearing up are **intended, respected parts of *Winghound***.
- **Early Game vs. Gear-Up Wall**: Chapters/Acts 1 and 2 serve as a readable early game where modest gear and clean flying carry you through. By Act 3 and beyond, *Winghound* explicitly requires gearing up: leftover weak `iLvl 1` builds must visibly fall off in both damage and survivability so upgrading into current-Act weapons, modules, and Power Cubes matters.
- It is completely fair for a player to hit a Boss Tier or Campaign Act wall, fail or plateau, and repeat stages to farm higher-slot chassis, sharper module synergies, stronger Power Cubes, or chase Boss-only Relics.
- Loot drops stay intentionally tight (`~1–2` drops per stage total) so each Brass-Forged, Ace-Grade, or Legendary crate feels earned and immediately tempting to test in the Hangar.
- Never silently soften progression walls with charity drops, inflated weapon `iLvl` leaps, or invisible pity damage; let better theorycrafting and Act-matched gear upgrades be what breaks through a wall.

### 1.4 Item Level as a Build-Churn Nudge (and Strict Weapon Cap)
Item Level scales on a 10-levels-per-Act ladder (`+3.2%` compounding per level, `1.032^(iLvl - 1)`, `~+37%` per full 10-level Act) paired with uniform `~14%` Rarity steps.
- **Why**: Every `+5 iLvl` (`+17.1%`) strictly outpaces `+1 Rarity` (`~14%`). Great mid-Act Ace or Legendary finds remain rewarding for 1–2 stages, while advancing into the next Act (`+10 iLvl`) decisively forces item churn into higher-`iLvl` chassis, ordnance, and Power Cubes rather than carrying an `iLvl 1` combo into Act 3+.
- **Strict Monster-Level Weapon Cap**: **No source—not even Minibosses, Act Bosses, Treasure Cats, or Wave Event caches—may ever drop a Weapon with `itemLevel > monsterLevel`.** Early extra weapon slots and premature chassis tiers trivialize content and make every other drop redundant. Modules and Power Cubes retain a capped `+1` (Miniboss) or **`+5` to `+9` iLvl next-Act upper-band chase roll** (Act Boss, e.g., `iLvl 15–19` from the Lv 10 Act 1 Boss) so beating an Act Boss can reward a genuinely exciting future-Act piece rather than a floor-level drop.
- **Endgame Tension**: This churn nudge works brilliantly across campaign arcs, while its ideal behavior in deep endgame remains an explicitly tracked open design question (see [Section 11.3](#113-endgame-item-level-handling-open-design-question)).

### 1.5 Physical Risk-Reward & Bullet-Hell Readability
Power fantasy never comes at the cost of unreadable chaos.
- **Physical Loot Pressure**: Zero map-wide loot vacuum—Barnaby must weave through fire to physically collect dropped crates before their countdown arcs expire.
- **60fps Visual Legibility**: Incoming enemy danger always wins visual contrast over friendly fireworks, and fair telegraphs precede every high-threat hazard.
- **360° Sky Arena**: Combat is a full arena, not a vertical scroller in a wide box. Barnaby starts in the centre, enemies arrive from all four edges (with warnings), regular units hover on a ring around him rather than in a band at the top, and bosses can hit him from any angle. The world stays 1280×720 (16:9); phones fly in landscape.
- **ARPG Soak Is a Pillar, Not a Bug**: Hull, Armor, Evasion and Energy Shield absorbing some hits is intended (Winghound is an ARPG/bullet-hell hybrid). Balance around chip damage and a few near-impossible moments; never toward one-hit-kill purity. Prefer longer telegraphs and grace over lower damage when something feels unfair.

---

# Part II · Visual Identity, Roster & Combat Feel

## 2. Critters First, Art Direction & Color Grammar (60–30–10)

### 2.1 The 70 / 30 Silhouette Contract
- **70 / 30 Split**: Every flying unit must read unmistakably as a **cat (enemy)** or **dog (player)** first (`65–70%` of visual mass), and as a vintage aircraft second (`30–35%`).
- **Expressive Anatomy**: Pointed ears, whiskers, furrowed brows, aviator goggles, monocles, outstretched paws/toe-beans, puffed fur, and streaming tails are the primary focal read—never hide the animal inside a tiny cockpit dot.
- **Strapped-On 1930s Gear**: Canvas wings, riveted brass collars, leather harnesses, wing-mounted props, yarn-bomb slings, and shoulder rifles are **buckled onto** the animal's body rather than enclosing it in a smooth metal fuselage.
- **Boss Exception (Fused Dreadnought)**: Boss airships fuse a colossal aristocratic cat warlord directly into the prow of a riveted brass dreadnought so the feline face still dominates the silhouette.

### 2.2 Art Direction & Materials
- **Medium**: 1930s hand-painted gouache & bold dark-ink linework (*Porco Rosso* meets illustrated pulp aviation posters).
- **Linework**: Crisp hand-inked dark exterior outlines (`#16121A` / `#1E1820`) around every unit so silhouettes pop cleanly against the sky at 60fps.
- **Materials**: Oil-stained brown leather, riveted antique brass, patched warm canvas, crimson lacquer, cream silk, and textured fur coats (stripes, calico patches, Siamese points, Persian fluff, scruffy terrier tufts).
- **Strictly Banned Clichés**:
  - No neon cyberpunk cyan/magenta glow or sci-fi laser aesthetics.
  - No glossy 3D plastic/toy renders or smooth airbrushed gradients without ink structure.
  - No cold realistic military jets, gray steel stealth silhouettes, or generic geometric bullet-hell ships.

### 2.3 Color Grammar & Layer Contrast (60–30–10)

| Layer | Budget | Palette & Purpose |
| --- | --- | --- |
| **Sky Arena** | 60% | Calm, low-contrast backdrop (e.g., Twilight Airspace `#0D1526` → `#162138` → `#262335`), faint brass compass lines, and drifting clouds. Never competes with bullets. Combat draws a cached, heavily blurred and desaturated copy of the Act painting (`rendering/calmBackdrop.ts`) so painted biplanes, airships and towers never read as units. Future biome arcs must preserve this calm low-contrast luminance envelope. |
| **Critters & Craft** | 30% | Warm natural fur palettes (ginger tabby, white/rust/charcoal calico, cream/espresso Siamese, gilded cream Persian, russet terrier) paired with antique brass (`#D4A048`) and deep crimson (`#991B1B`). |
| **Ordnance & Danger** | 10% | Maximum-contrast focal hues: enemy shots use glowing crimson, amber-yarn, or magenta-claw cores with pure ivory centers; player shots use sunlit gold/amber brass, arc-sky bolts, and emerald Overcharge; Barnaby carries a soft ink under-glow so he separates from any backdrop, and the optional "Show Hitbox" overlay draws his real `8px` core + wing roots. |

---

## 3. Visual Clarity, Telegraphing & Combat Feel

### 3.1 Non-Negotiable Canvas Layer Order
Every frame renders in a strict depth stack so friendly explosions never blind the player to lethal shots:
1. Outer bleed & Sky Arena (Biome gradient, compass rings, parallax clouds)
2. **Sky Event Under-Layer** (Hold the Line beacon ring, Flak Barrage danger reticles) and **Spawn Edge Chevrons** for every pending regular edge spawn
3. **Friendly AoE Under-Layer** (Napalm lingering fire zones, Flak airburst shock rings)
4. Physical Loot Crates (with countdown arc)
5. Cat Enemies & Boss Dreadnoughts (with hit-flash silhouettes)
6. Player Projectiles & Arc Lightning Bolts
7. Barnaby (with ink under-glow, Shield shimmer, evade ring, near-miss skim sparks, and the optional hitbox overlay)
8. **Enemy Projectiles** (always above friendly AoEs and player shots)
9. Particles, Floating Combat Text, Aim Reticle, Arena Border & Touch Sticks

### 3.2 Player Visual Clarity Controls
Accessible live in the HUD, Pause Menu, and Title Screen (persisted locally):
- **Subtle Projectile & AoE Outlines**: Toggleable shape-hugging subtle **green** outline on player projectiles, shrapnel, arcs, and friendly AoEs, paired with subtle **red** outline on enemy projectiles—preserving each shot's silhouette and hue identity.
- **Player Shot Opacity Slider (`30%`–`100%`)**: Dims player projectiles, arcs, and friendly fire zones down to `30%` minimum while keeping all incoming enemy bullets at `100%` contrast.
- **Show Hitbox (OFF by default)**: Draws Barnaby's true hitbox (core + wing roots) so players can learn that the outer wings are safe skin.
- **HUD Gets Out of the Way**: The hull card (top-left), ordnance strip (bottom-left) and encounter strip / flight briefing (top-centre) fade to ~35–40% while an enemy or enemy bullet is underneath them. Regular hover anchors are also pushed out of the HUD corners (`HUD_KEEP_OUT_RECTS`).
- **One Text Block at a Time**: Radio chatter waits (paused and hidden) while an in-combat flight briefing is on screen, then resumes.

### 3.3 Fair Telegraphing & Grace Windows
- **Sniper Sightlines**: Siamese Snipers lock a crisp crimson laser-sight telegraph before releasing fast claw-needles.
- **Flak Artillery Reticles**: Flak Barrage renders expanding inner detonation fuses (`1.55s` countdown) with rotated rangefinder crosshairs before detonating.
- **360° Entry Warnings (every regular edge spawn)**: The engine's spawn director (`engine/spawnDirector.ts`) shows a pulsing edge chevron `0.9s` before each regular unit enters, picks an entry point just outside the visible `arenaBounds` and `>= 220px` from Barnaby, never spawns through canyon/ceiling walls, rarely uses the edge Barnaby is hugging, and grants a universal `0.65s` entry grace before the unit can fire. Edge weights ease in: Act 1 opens ~55% top, Act 3+ is even. Unauthored regular spawns arrive as **squadrons** (3 in the campaign, 2 in endgame modes) that share an edge and hover on a shared bearing (±0.32 rad), with anchors kept `>= 95px` apart: packs stay inside chain/splash/On Hit range (Arc Spark jumps `145px`) at the old top-band density without stacking, and threats read as "a squadron from the left". Bosses keep their own banners/intro beats.
- **Truthful Hitboxes**: Enemy bullet hitboxes align tightly to solid visual cores. Barnaby's hitbox is an `8px` fuselage core plus a `12.5px`-half-span, `4px`-radius capsule over the inner wing roots (rotating with the sprite, ~16.5px reach on a 70px sprite). Enemy bodies use a larger `16px` contact radius ("rams are big, bullets are small").
- **Near-Miss Skim (cosmetic)**: A bullet that crosses the painted outer wing (within `13px` of the hitbox) without touching it fires one brass spark, a tiny wing flutter and a very quiet rate-limited "whff". It explains the overlap as a dodge; it is not a graze mechanic and grants nothing.
- **Top-Anchored Bosses in a 360° Arena**: Bosses still patrol near the top as set pieces, but their aimed specials are not clamped to the lower half, sweeping curtains and lane fans centre on a slowly tracked bearing toward Barnaby (`0.7 rad/s`, slower than he can circle), and parking above or on top of a boss for ~1.1s triggers a telegraphed close-quarters ring (0.75s charge, 16 slow orbs).
- **3-Shape Telegraph Visual Grammar (`src/game/rendering/hazardsRenderer.ts`)**: Arena hazards preserve Act/boss palettes while enforcing three unmistakable shapes with dark contrast backing halos (critical over bright Act 3 magma and Eternal Light gold cathedral backdrops):
  1. **Imminent burst / strike zone** (`lavaFissures`, `runeSeals` smash/sigil, `vaultLockboxes`, `volatileBlasts`, `prismPylons`, `prismTripwires`, `solarSundials`, `mawJawRails`): dark ink backing + **dashed danger perimeter** + inward fill/countdown clock (damage triggers when the fill hits the perimeter).
  2. **Lingering floor hazard** (`webSlowZones`, `mawVortexes`, `isVoidWell` gravity pull rim): **solid outer rim with inward hazard teeth** (never dashed) so sustained floor effects never masquerade as imminent blasts.
  3. **Safe pocket / breach opening** (`sanctuaryZones`, `stormEye`, `haloMines` center eye & breach notch, `isBoneCage` exit gates): **calm solid emerald/ivory rim + directional chevrons** (never dashed).
- **Universal Boss Fairness Contract (`npm run boss-audit`)**: Every boss across Phases 1–3 must pass automated checks proving (a) **Base-Speed Reachability** — whenever any telegraphed hazard fires or activates, a safe point inside `arenaBounds` is reachable at Barnaby's base speed (`306 px/s`, reduced by active web slow) after a `0.25s` reaction window without requiring Chaff; (b) **No Safe Spots & No Bullet-Soup Overload** (`2.0–18.0` stationary hits/14s, `0` AFK spots, `<= 5.6s` dry gap); and (c) **Zero Duplicate Signature Specials** with a non-empty mechanic fingerprint per boss.

### 3.4 Tactile Audio, Controls & UI Cleanliness
- **Synthesized WebAudio Feedback**: Zero-dependency procedural WebAudio cues differentiate firing cadence, hits, crits, explosions, boss phase shifts, crate pickups, beacon secures, and Sky Event alerts (with global mute toggle `M`).
- **Desktop & Mobile Parity**: WASD/Arrows + Mouse/Auto-Aim on desktop; floating multi-touch virtual move/aim sticks + predictive velocity-leading auto-aim + tap-to-swap Hangar on touch devices. Focus (slow-move) mode was cut after playtests showed nobody used it; don't reintroduce it without a playtest asking for it. Phones must be in **landscape** during a sortie: portrait pauses the sim behind a "turn your phone sideways" overlay (menus keep their portrait layout).
- **Clean Player-Facing UI**: No raw telemetry spam, drop percentage tables, wave-count boilerplate, or cluttered EHP spreadsheets in player-facing screens. Stage drop bonuses communicate via a semantic item-type icon plus a brief plain-language hint (e.g., *"Higher chance of Projectile modules dropping"*). Hard defense caps (`85%`/`90%` Armor, `80%`/`85%` Evasion) reveal cleanly on hover/focus in the Defense Bay; internal EHP and tier grades remain strictly in dev balance reports.
- **Plain-Language Hangar (v1.17.0)**: Every weapon shows a generated chain readout under the barrel (`src/game/chainReadout.ts`, e.g. *"Fires 2× Rivet Bolt. On hit → launches Arc Spark (+72% from Heavy Shot)."*) and dead slots are explained in words. Jargon goes through one shared `<Term id>` glossary popover (`src/components/Term.tsx`, `src/game/glossary.ts`): iLvl, Payload, trigger depth, rarity chips, build rating, firing order. Badges that need more than ~5 words to explain get a plain label instead (`4T1` → slot number + "Trigger 1"). Weapon multipliers appear once (bench detail header). Raw compiler summaries/warnings are dev-only.
- **Progressive Disclosure & Generic New-Tab Spotlights**: Hangar filter tabs, the Defense bay tab, and the Forge tab appear only once the player owns (or has slotted) an eligible item, derived from inventory. A generic first-seen spotlight registry (`FIRST_SEEN_SPOTLIGHT_REGISTRY` in `src/game/tutorialTriggers.ts`, persisted via `SavedProgress.seenSpotlights` with legacy-flag defaults) highlights each newly unlocked tab once with a ≤ 25-word card.
- **Zero-Pause First-Flight Onboarding (v1.17.0, ADR `0010`)**: Tutorials never pause combat (`useTutorials.ts` never calls `setCombatPaused`). Stage 1-1's scripted `On Hit` crate auto-equips into the starter chain (`autoEquipStageOneOnHit`) with a bypass-hold Barnaby radio line so `Rivet Bolt → On Hit → Arc Spark` fires immediately in combat. First-ever 1-1 clear grants a guaranteed `iLvl 1` Standard **Flak Canister** and pulses the debrief Hangar button; the first Hangar visit runs a 2-card goal-framed lesson (Card 1 points at the chain readout; Card 2 asks the player to slot a module and only reveals highlights after ~8 s of inactivity or a wrong action; Done shows a Before → After chain readout and DPS/rate delta). Stage 1-2's Energy Shield cube triggers one non-blocking HUD/radio line and highlights the Hangar button only in calm windows between waves; Act 3 Armor Shell uses a ≤ 14-word non-blocking banner with `<Term>` popovers plus a radio line. All tutorial copy lives in `src/game/tutorialCopy.ts` and is guarded by automated word-limit unit tests.
- **Dev-Only Extra Hover Info (Opt-In, OFF by Default)**: Technical balance internals that help catch tuning issues during playtesting—such as exact drop-weight percentages, finale chase `iLvl` bands, weapon `iLvl` caps, wave counts, emphasis enemy archetypes, and internal biome IDs—must **never** clutter the default player UI, but should be exposed via an opt-in **Dev Extra Hover Info** toggle inside the `Dev / Reset` settings drawer (persisted locally, toggled **OFF** by default). Every new campaign/loot/encounter UI surface should keep player copy concise while attaching its verification numbers to this dev hover inspector.

---

## 4. Canonical Roster & Technical Sprite Pipeline

### 4.1 Shipped Roster

- **Barnaby the Winghound (Player)**: Plucky scruffy russet terrier ace strapped into a riveted crimson-and-brass twin-wing harness with amber goggles, billowing cream silk scarf, and spinning brass nose prop. Drawn facing **UP (12 o'clock)**.
- **Tabby Scout ("Ginger Pouncer")**: Fierce orange striped tabby in a superman-pounce pose with riveted cream-and-slate monoplane wings and collar prop. Enters into readable sine patrol lanes; fires **1 aimed crimson shot** (`14` base dmg).
- **Calico Bomber ("Chonk Carrier")**: Plump tri-color calico flying like a furry loaf-blimp with stubby biplane wings and twin props. Cruises steadily side-to-side; fires a bracketing yarn salvo and drops a **Yarn-Snare Ring** mine just short of Barnaby that arms (`1.25s`, at most 2 live rings per pack) and releases one expanding ring with a walkable notch (`26` base dmg). Gentle Act 1 introduction of the notched ring-mine family.
- **Siamese Sniper ("Razor Dart")**: Sleek cream-and-espresso Siamese diving like a dart with a brass targeting monocle and shoulder sniper barrel. Perches high, locks a sightline telegraph, and fires a **fast heavy claw-needle** (`44` base dmg; twin on Elites).
- **Gilded Persian ("Treasure Cat")**: Lavishly pampered cream-and-gold Persian smuggler strapped to an overloaded brass-and-velvet cargo harness overflowing with loot pouches. Drifts slowly from one side of the arena to the other during the *Treasure Cat* Sky Event—zero body-collision damage, chunky Boss-tier HP check (`420` base HP), non-punitive escape if missed, and canonical Boss-tier spoils if downed.
- **Baron von Whiskers ("Dread-Cat Dirigible")**: Colossal aristocratic cat warlord in a spiked brass Pickelhaube helmet and golden monocle fused atop a brass-and-crimson cat-eared zeppelin dreadnought. 3-phase top-sky boss encounter (`24` spread / `48` heavy base dmg) with phase-shift bullet clears and guaranteed high-rarity spoils.

### 4.2 Guidelines for Future Cat Squadrons
Every future enemy added across new campaign arcs must follow **Breed = Role Silhouette**:
- *Sphynx Interceptor*: Hairless high-speed flanker with twin turbo-ear intakes.
- *Maine Coon Carrier*: Massive fluffy fortress launching miniature kitten drones.
- *Tuxedo Duelist*: Monocled fencing ace weaving sweeping curved volleys.
- *Scottish Fold Mortar*: Compact round artillery cat lobbing telegraphed high-arc shells.

### 4.3 Technical Sprite Pipeline
1. **Orientation Contract**:
   - **Enemies & Bosses**: Top-down overhead sprite facing straight **DOWN (6 o'clock)** so the cat's face, ears, goggles, and whiskers face Barnaby right-side up (`ctx.rotate(enemy.angle - Math.PI / 2)`).
   - **Player (Barnaby)**: Top-down overhead sprite facing straight **UP (12 o'clock)** (`ctx.rotate(player.aimAngle + Math.PI / 2)`).
2. **Chroma-Key Isolation Rule**:
   - Generate on a **flat, solid, uniform pure chroma-key green (`#00FF00`)** background with zero cast shadows, no sky, no clouds, no gradient, and generous margins.
   - **Zero Green Inside Subject**: Never place green on fur, eyes, scarves, or brass gear (always use amber/gold or icy-blue eyes).
3. **Runtime Alpha Extraction**:
   - Loaded via relative asset paths (`./src/assets/images/...`) for clean local and subfolder deployments.
   - Processed once at load time via green-excess chroma-keying + edge green-despill + tight bounding-box crop + pre-baked pure-white hit-flash silhouette canvas. Procedural Canvas fallbacks always remain wired so zero frames render blank.

| Unit / Slot | File Path (Relative) | Aspect | Facing |
| --- | --- | --- | --- |
| Title Key Art | `./src/assets/images/winghound_title_keyart_1795805156202.jpg` | 16:9 | Hero |
| Barnaby Portrait | `./src/assets/images/barnaby_pilot_portrait_1795805155837.jpg` | 1:1 | Portrait |
| Campaign Descent Map | `./src/assets/images/campaign_descent_map_1796202339952.jpg` | 4:3 | Chart |
| Act 1–4 Battle Backdrops | `./src/assets/images/bg_act{1..4}_*.jpg` | 16:9 | Arena |
| Barnaby (Player) | `./src/assets/images/dog_barnaby_player_1795831769523.jpg` | 1:1 | Up (12:00) |
| Act 1 Roster (Tabby, Calico, Siamese, Persian, Baron) | `./src/assets/images/cat_*_17958*.jpg` | 1:1 / 4:3 | Down (6:00) |
| Act 2 Roster (Skitter, Weaver, Fang, Arachne) | `./src/assets/images/spider_*` & `boss_arachne_*` | 1:1 / 4:3 | Down (6:00) |
| Act 3 Roster (Magma Lynx/Tortie/Caracal v2, Ignis) | `./src/assets/images/magma_*_v2_*` & `boss_ignis_*` | 1:1 / 4:3 | Down (6:00) |
| Act 4 Roster (Hell Imp/Gargoyle/Warlock v2, Purrdition) | `./src/assets/images/hell_*_v2_*` & `boss_purrdition_*` | 1:1 / 4:3 | Down (6:00) |
| Defense Power Cubes (Armor, Evasion, Shield, Hull) | `./src/assets/images/cube_{armor_plate,evasion_gyro,shield_coil,hull_frame}_v2_17962181*.jpg` | 1:1 | Isometric Icon |
| Gilded Baron Bazaar Backdrop | `./src/assets/images/baron_bazaar_backdrop_1796303224782.jpg` | 16:9 | Modal Hero |
| Cracked Gilded Baron Cargo Barge | `./src/assets/images/baron_cracked_barge_1796303223276.jpg` | 1:1 | Top-Down Dock |
| Boss & Merchant Radio Portraits (5) | `./src/assets/images/portrait_{baron_whiskers,arachne_silk,ignis_vulcan,lord_purrdition,gilded_baron}_*.jpg` | 1:1 | Portrait |
| In-World Loot Crates (Weapon, Module, Cube, Relic) | `./src/assets/images/loot_{weapon_crate,module_canister,cube_crate,relic_chest}_17963082*.jpg` | 1:1 | Top-Down Crate |
| Endgame Bounties — Grand Sovereign Bullion & Portrait | `./src/assets/images/{boss_vault_king_1796478950483,portrait_vault_king_1796478953312}.jpg` | 4:3 / 1:1 | Down (6:00) / Portrait |
| Endgame Bounties — Craft Orb & Warrant Scroll Pickups | `./src/assets/images/{loot_craft_orb_1796478953223,loot_warrant_scroll_1796478953783}.jpg` | 1:1 | Top-Down Pickup |
| Hangar Workshop, Plane Mount, Defense Cutaway, Forge Stage & Supply Crates (10) | `./src/assets/images/hangar_{workshop_backdrop_1796735331921,plane_mount_1796735330809,plane_defense_cutaway_1796736709615,defense_bulkhead_1796735333850,forge_stage_1796736711318,crate_wood_texture_1796735336286,crate_ordnance_1796736711921}.jpg` + `weapon_class_{rotary_twin_1796736711011,flak_heavy_1796736712841,arc_rail_1796736713744}.jpg` | 16:9 / 4:3 | Hangar Bay / Shelf / Crate |
| Hangar Barnaby Mechanic Portrait | `./src/assets/images/hangar_barnaby_mechanic_1796735333085.jpg` | 1:1 | Portrait |
| Endless Dark Strata I–V Descent Map & Arena Backdrops (10) | `./src/assets/images/map_space_{void_open_1796733337098,stratum2_echoes_1796747668674,stratum3_smoldering_1796747671725,stratum4_sanctum_1796747674224}.jpg`, `map_abyss_deep_angler_maw_1796732663965.jpg`, `bg_endless_dark_1796389377547.jpg`, `arena_space_{stratum2_echoes_1796747669356,stratum3_smoldering_1796747672911,stratum4_sanctum_1796747676443}.jpg`, `arena_endless_tier5_angler_maw_1796732667312.jpg` | 16:9 | Map / Arena |
| The Final Maw — Leviathan-Cat Charybdis, Abyssal Trench Arena & Refit Altar Backdrop (3) | `./src/assets/images/boss_maw_leviathan_1796812372672.jpg`, `arena_final_maw_trench_1796812375200.jpg`, `maw_altar_backdrop_1796812374965.jpg` | 4:3 / 16:9 | Down (6:00) / Arena / Modal |

### 4.4 Living Asset Quality Register *(Mandatory Honest Evaluation)*

> **Standing Requirement**: Going forward, *Winghound* maintains a candid, up-to-date evaluation of visual and audio asset quality across **every** shipped feature. Whenever a **new feature, biome, enemy, boss, item category, UI surface, or VFX/audio system** is added—or an existing asset is upgraded—the author **must** extend or update this table with an **honest evaluation** before shipping. Never inflate grades: generic icon-library glyphs (`lucide-react`), static cutouts lacking animation, or procedural Canvas placeholders must be graded candidly (`B` or `C`) so polish debt stays visible and actionable.

**Quality Grading Rubric**:
- **`A` — Ship-Ready Bespoke**: High-craft painted gouache/ink raster art or bespoke artwork fully aligned with the 1930s aviation/critter bible with zero noticeable gaps.
- **`B` — Solid / Shipped, Clear Polish Headroom**: Bespoke art or crisp domain SVG that reads cleanly at target size, with concrete known polish opportunities (e.g., static cutout without multi-frame animation, or vector silhouette rather than painted raster).
- **`C` — Functional Placeholder / Basic**: Procedural Canvas geometry, generic icon-library glyph (`lucide-react`), or minimal synth/VFX that communicates mechanics cleanly but lacks bespoke craft.
- **`D` — Missing / Broken / Off-Style**: Missing asset, broken crop/alpha, or off-bible aesthetic (must be fixed before shipping).
- **Enemy Cat-Recognizability Rating (`1–10`, Mandatory for Feline Units)**: Every active feline enemy and boss sprite is also scored `1–10` on how immediately it reads as a cat at top-down combat scale (`70/30` critter-over-craft silhouette, visible ears/whiskers/slit eyes/muzzle/paws, downward orientation). Target floor is **`>= 7.5/10`**; any feline unit scoring **`<= 6/10`** is flagged as priority repaint debt.

| Feature / Surface | Asset Type & Location | Grade | Honest Evaluation & Known Gaps |
| --- | --- | :---: | --- |
| **Title Key Art & Barnaby Portrait** | Painted 16:9 hero & 1:1 portrait (`winghound_title_keyart_*`, `barnaby_pilot_portrait_*`) | **A** | Strong 1930s gouache tone, cohesive warm palette, clean negative space on Title Screen. |
| **Campaign Vertical Descent Map** | Painted 4:3 stratified chart (`campaign_descent_map_*`) + SVG routes | **A** | Distinct 4-biome geological strata aligned to interactive waypoints; very legible and atmospheric. |
| **Act 1–4 Battle Backdrops** | 4 painted 16:9 arena canvases (`bg_act1..4_*`) with parallax + 60% scrim | **A** | Cohesive biome identity (Twilight, Caverns, Molten, Sanctum) while keeping enemy bullets high-contrast. |
| **Defense Power Cubes (4 Pillars)** | 4 painted 1:1 isometric cube illustrations (`cube_*_v2_17962181*.jpg` via `PowerCubeIcon`) | **A** | Cohesive riveted-brass/gouache art across Armor, Evasion, Shield, and Hull in Power Grid, Cargo, Stats Strip, and EndModal; v2 pass boosted pillar color prominence (amber, emerald, sky-blue, crimson-rose) for instant small-size readability. Could still add subtle animated synergy gleam later. |
| **Gilded Baron Bazaar Backdrop** | Painted 16:9 gouache scene (`baron_bazaar_backdrop_1796303224782.jpg`) + CSS lantern glow, twinkling gold glints & dust motes | **A** | Rich 1930s smug Persian baron on coin hoard with clean darkened shelves and lightweight reduced-motion-safe ambient sparkle polish. |
| **Cracked Gilded Baron Barge Dock** | 3-frame articulated top-down sprite (`baron_cracked_barge_1796303223276.jpg` + `barge_swell` keyframes) + animated open vault hatch, fluttering crimson-gold pennants, flickering brass deck lanterns & glints (`arenaRenderer.ts`) | **A-** | Reads unmistakably as an interactive treasure barge with gentle hull swell in combat and expanded Frame 2 hull matching the swung-open golden brass vault doors on wave clear, paired with fluttering pennants, flickering gunwale lanterns, and gold glints. |
| **Brass Scrip Currency Icon** | Bespoke stamped brass coin SVG (`BrassScripIcon.tsx`) across HUD, Campaign Map, Hangar, Salvage & Bazaar | **B+** | Crisp 1930s winged-chevron brass coin silhouette that stays legible down to 10–13px; clean vector emblem rather than painted raster. |
| **Player Unit — Barnaby** | 3-frame hand-painted banking spritesheet (`player_barnaby_sheet_1797043597962.jpg`) + layered canvas scarf, slipstreams, prop blur & recoil (`entitiesRenderer.ts`) | **A** | Crisp brass/gold biplane with crimson cowling & trim matching the title key art, switching live across 3 hand-painted left-bank / level / right-bank frames (`p.bank`) paired with billowing silk scarf, wingtip slipstreams, spinning brass prop blur, and muzzle flash. |
| **Act 1–4 Boss Dreadnoughts (4)** | 4/4 hand-painted 3-frame boss sheets (`boss_zeppelin_sheet_*`, `boss_arachne_sheet_*`, `boss_ignis_sheet_*` w/ canonical v2 Frame 0, `boss_purrdition_sheet_*`) + T2 articulated poses + layered animations (`sprites.ts`, `unitAnimations.ts`) | **A** | **Cat-Readability: `7.5–10/10`** (Baron `9.5`, Arachne `7.5`, Ignis `10`, Purr-dition `10`). All 4 Act bosses now animate live across dedicated hand-painted 3-frame sheets (patrol / telegraph-charge / roaring attack-recoil), with Tier-2 bespoke sprites also receiving load-time articulated keyframes. |
| **Act 1–4 Enemy Squadrons (12 + Treasure Cat)** | Hand-painted 3-frame `tabby_scout_sheet_*` & `treasure_cat_sheet_*` + load-time 3-frame articulated keyframes for all 11 remaining Act 1–4 mobs + 60fps per-archetype animations | **A** | **Cat-Readability: `9–10/10`** across all 13 Act 1–4 units. Tabby Scout banks & fires twin shoulder blasters, Treasure Cat shifts from smug cruise → startled pouch-hug bank → panicked coin-spill flee, and every Act 1–4 squadron unit runs state-driven 3-frame articulated keyframes (future polish headroom: optional hand-painted sheets for non-marquee mobs). |
| **Ordnance Projectiles — UI Icons (14 Core · 8 Exp.)** | Bespoke 32×32 metallic/gouache armory plaque SVGs (`ProjectileIcon.tsx`) | **A-** | All 14 non-experimental projectiles (`rivet`, `flak`, `flare`, `arc`, `sawtooth`, `napalm`, `glaive`, `mine`, `vortex`, `mortar`, `soul_lance`, `beam`, `siren`, `chaff`) upgraded with directional metallic/gouache SVG gradients, `#16121A` dark-ink contours, rivets, beveled plaque frames, and 1:1 silhouettes synced to their upgraded combat shots. Honest headroom to S+: still crisp vector art rather than individually hand-painted raster plates, and the 8 experimental icons still use flat fills (`B+`) pending graduation. |
| **Modifiers, Multicasts & Triggers — UI Icons (19)** | Bespoke 32×32 framed SVGs (`ModuleIcon.tsx`) in Bench, Cargo, HUD chain strip & EndModal | **B+** | Eliminates generic Lucide placeholders across all 10 Modifiers, 3 Multicasts, and 6 Triggers; reads cleanly down to 18px in HUD; vector art rather than painted raster plates. |
| **Weapon Chassis — UI Icons (9)** | Bespoke 32×32 metallic-shaded armory plate SVGs (`WeaponIcon.tsx`) in Rack, Bench, Map Launch Bar, HUD & EndModal | **A-** | Distinct 1930s brass/gunmetal/copper silhouette per chassis upgraded with directional metallic SVG gradients, specular bevels, drop shadows, and riveted enamel plate frames; crisp vector craft rather than painted raster plates. |
| **Sky Event Badges & In-World Telegraphs (5)** | Bespoke framed HUD SVGs (`SkyEventIcon.tsx`) + upgraded Canvas telegraphs (`waveModifiers.ts`) | **A-** | Clear event emblems in the HUD banner paired with counter-rotating brass aviation astrolabe beacons (with emerald sonar lock-in pulses and brass nameplates), vintage Flak optical rangefinders (with dark flak-smoke + brass shrapnel bursts), and dual-layered stenciled Swarm chevrons with ETA bars; procedural Canvas craft rather than painted flipbook textures. |
| **Defensive Relics — UI Icons (11)** | Bespoke framed SVGs (`RelicIcon.tsx`) wired to `RelicRackPanel` & `EndModal` | **B** | Complete custom icon coverage for all 11 unique relics; system is currently tabled pending endgame rework (would benefit from painted raster art when un-tabled). |
| **Combat Projectiles — In-Game Canvas (14 Core · 8 Exp.)** | 2× HiDPI supersampled Canvas 2D stamps (`sprites.ts`) + live per-archetype flight VFX, zones, beams, sirens & bespoke blast rings (`projectilesRenderer.ts`, `effectsRenderer.ts`) | **A-** | Upgraded all 14 non-experimental projectiles to 2× HiDPI dark-inked (`#16121A`) 1930s gouache/metallic stamps with unmistakable per-archetype flight identity (Mach-chevron rivets, charcoal flak smoke & shrapnel, 4-point magnesium flare corona, twin-forked Tesla lightning, heat-escalating sawtooth ricochets, sunlit-gold Return-Cut glaive shift, 3D lofted magma mortar w/ ground shadow, twin-braided soul-lance wake, tumbling metallic chaff foil, swaying napalm flames, inward-spiraling Faraday vortex w/ core anchor, clockwork mine radar sweep, Carbon-Arc anamorphic diffraction cross-stars, Dive-Siren optical bombsight w/ Doppler whistle rings) and 6 bespoke non-experimental blast rings (`flak`, `napalm`, `mine`, `vortex`, `magma`, `siren`). Honest headroom to S+: still procedural Canvas 2D geometry/VFX rather than hand-painted raster sprite sheets or flipbook explosion textures, and the 8 experimental projectiles await the same dark-ink stamp pass upon graduation. |
| **Category / Drop-Bias Micro-Icons** | Bespoke 16×16 1930s aviation/ordnance SVG emblems (`ItemTypeIcon.tsx`) | **B+** | Replaced all 10 stock `lucide-react` glyphs with cohesive hand-crafted aviation micro-emblems (`weapon`, `projectile`, `module`, `modifier`, `multicast`, `trigger`, `defense`, `cube`, `boss`, `relic`) legible down to 12–14px; clean vector emblems rather than painted raster. |
| **In-World Loot Crates & Pickups** | 4 chroma-key painted 1930s gouache crates (`loot_weapon_crate_*`, `loot_module_canister_*`, `loot_cube_crate_*`, `loot_relic_chest_*`) + floating bob, rarity aura & countdown arc | **A-** | Bespoke painted mahogany weapon parachute crate, brass ordnance canister, riveted power-cell box, and gilded winged relic lockbox with pillar/projectile color pips and instant procedural fallback; no parachute-descent arrival animation yet. |
| **Combat VFX (Explosions, Fire/Vortex Zones, Hit Sparks)** | Typed zero-GC Canvas 2D VFX pool (`renderer.ts`, `unitAnimations.ts`) + biome-themed death bursts | **B+** | Upgraded enemy deaths to multi-layer biome bursts (Sky feathers/smoke/sparks, Cavern amethyst shards/web filaments, Molten basalt shards/volcanic embers, Sanctum bone shards/brimstone sparks, Treasure tumbling gold coins) while preserving 60fps pooling and under-layer clarity; still procedural canvas shapes rather than painted flipbook smoke/flame sheets. |
| **Hero, Boss & Merchant Radio Portraits (10/10 Complete)** | 10 dedicated 1:1 painted gouache portraits (Barnaby + 3 painted expressions, Baron, Arachne, Ignis, Purr-dition, Nyx, Charybdis `portrait_charybdis_maw_*`, Solarius `portrait_solarius_light_1797043596528.jpg`, Vault King, Gilded Baron) + mood-reactive `SpeakerPortrait` animations (`RadioChatterOverlay.tsx`, `BazaarModal.tsx`, `EndModal.tsx`) | **A** | 100% painted portrait coverage with zero green-screen combat cutouts, cohesive 1930s gouache & bold ink linework, Barnaby expression swapping (`proud`/`fierce`/`alert`), and reduced-motion-safe speaking/fierce/proud/smug/alert portrait cadences with brass-pinned rim lighting across Radio Chatter, Bazaar, and Debrief modals. |
| **Cockpit Radio Chatter HUD & Bazaar Speech Strip** | Click-through bottom-right cockpit overlay (`RadioChatterOverlay.tsx`) + live Bazaar header strip + reduced-motion-safe 4-bar analog VU meter | **A** | Clean translucent brass-framed transceiver layout that stays out of combat sightlines, auto-advances with pause-aware reading timer, animates a subtle vintage VU signal meter during transmissions, and dismisses via `X`. |
| **Boss Special Attack — Baron's Imperial Yarn-Ball** | Procedural Canvas 2D giant spinning brass-and-crimson yarn sphere + wide corridor lane telegraph (`projectilesRenderer.ts`, `act1SkyArmada.ts`) | **C+** | Clear, high-contrast functional placeholder with marching-chevron danger lane, prow charge inflation, yarn strand wrap, riveted brass core, truthful collision ring, and wake sparks; procedural Canvas placeholder intentionally tracked for a future hand-painted 1930s gouache raster sprite upgrade. |
| **Boss Special Attack — Arachne's Crystal Silk-Trap Loom** | Procedural Canvas 2D overhead silk anchor lines, multi-lane amethyst skewer sightlines, spinneret glint & softened sticky cobweb zones (`act2SpiderCats.ts`, `hazardsRenderer.ts`) | **C+** | Crisp violet/gold sightline readability paired with tuned cobweb slow-zones (24% gentle snare) and crystalline harp-web audio (`playSilkLoomStrum`); procedural Canvas placeholder tracked for future painted cocoon & crystalline web sprite polish. |
| **Boss Special Attack — Ignis's Vulcan Crucible Meteor Slam & Caldera** | Procedural Canvas 2D locked impact crater crosshair, molten dive rails, prow bow-wave shock halo & rolling volcanic fissures (`act3MoltenCats.ts`, `hazardsRenderer.ts`) | **C+** | High-impact player-targeted kinetic dive-slam with early-locked anvil crater, blazing plunge spark wake, seismic shockwave ring, flanking tremors, and blast-furnace roar (`playFurnaceBeamRoar`); procedural Canvas placeholder tracked for future painted magma-crater/eruption flipbook polish. |
| **Boss Special Attack — Purr-dition's Crimson Lightning Hose & Sanctum Seals** | Procedural Canvas 2D braided 3-strand crackling Crimson Lightning Beam (`renderBossBeams`), sweep cone telegraph, Bone-Cage exit gates & Crimson Smash crater (`act4SanctumCats.ts`, `hazardsRenderer.ts`) | **C+** | Unmistakable Diablo-inspired braided crimson-gold lightning beam with truthful continuous line-segment collision, clear emerald Bone-Cage gates, and high-impact smash rings; procedural Canvas placeholder tracked for future painted gothic seal & lightning sprite polish. |
| **Audio, Acoustic Foley & Biome Music** | Layered WebAudio foley synth (`audio.ts`) + 8-track adaptive 1930s procedural score (`musicEngine.ts`) + persisted Music toggle (`TitleScreen.tsx`, `EndModal.tsx`) | **B+** | Zero-dependency layered acoustic noise-burst foley (muzzle cracks, brass casings, flak bursts, slipstream whoosh, shatter, blade slices, harmonic boss foghorn, giant cannon charge/boom, silk-loom strum, furnace beam roar, void phase/singularity cues, radio squelch) plus 8 adaptive biome/menu/boss/bazaar/endless-dark tracks with smooth pause/hangar ducking; synthesized WebAudio instruments rather than recorded studio stems. |
| **The Endless Dark Descent Map & Combat Backdrops (Strata I–V Gradual Reveal)** | 5 bespoke painted 16:9 map strata + 6 painted 16:9 combat arenas (`arena_space_stratum1_outer_rim_1796911243631.jpg`, `map_space_{void_open,stratum2_echoes,stratum3_smoldering,stratum4_sanctum}`, `map_abyss_deep_angler_maw`, `arena_space_{stratum2_echoes,stratum3_smoldering,stratum4_sanctum}`, `arena_endless_tier5_angler_maw`) + synchronized 10-band parallax & continuous cross-stratum blends (`descentMapLayout.ts`, `EldritchMawMapBackdrop.tsx`, `endlessDarkBackdrop.ts`) | **A** | Slow-burn 5-stratum environmental reveal synced between Map and Combat Arenas with dedicated border-free Stratum I Outer Rim painting, smooth mid-depth cross-stratum previews across Bands 2/4/6, and tight `1.11×–1.13×` bleed-crops trimming `map_space_stratum2_echoes` edges cleanly while keeping calm dark centers for crisp bullet contrast at every depth. |
| **Endless Dark Void & Deep Eldritch Squadrons (5) + Arch-Baroness Nyx (3 Animated Forms)** | 3-frame hand-painted Nyx Awakened sheet (`boss_nyx_sheet_1797043605832.jpg`) + load-time 3-frame articulated keyframes across Nyx Form I–II, Form V, and all 5 Void/Eldritch escorts + 1:1 Nyx radio portrait (`portrait_nyx_void_*`) + live astrolabe overlays | **A** | **Cat-Readability: `7.5–10/10`**. Nyx animates across swept-back glide, wide-spread wingbeat, and forward-wrapped eclipse-cast poses, while all 5 Void/Eldritch escorts now run state-driven 3-frame articulated poses (`wing_dive`, `shield_brace`, `sniper_aim`, `maw_jaw`, `mage_cast`). |
| **Tier-2 Void-Touched Eclipse Redraws (7 Bespoke · 4/4 T2 Act Bosses)** | 7 bespoke chroma-key gouache T2 redraws (`t2_boss_zeppelin_v2_1796911243067.jpg`, `t2_boss_arachne_1796648525159.jpg`, `t2_boss_ignis_1796648527630.jpg`, `t2_boss_purrdition_1796648534160.jpg`, `t2_tabby_scout_v2_1796911942082.jpg`, `t2_spider_skitter_*`, `t2_hell_gargoyle_*`) + load-time articulated T2 3-frame keyframes + Eclipse Obsidian/Kintsugi Gold procedural bake & brass astrolabe arcs (`sprites.ts`, `entitiesRenderer.ts`) | **A** | **Cat-Readability: `7.5–10/10`** (T2 Tabby Scout v2 `10`, T2 Baron v2 `9.5`, T2 Ignis `9.5`, T2 Purr-dition `9.5`, T2 Arachne `9`, T2 Hell Gargoyle `7.5`). Completed bespoke Eclipse Obsidian & Kintsugi Gold painted redraws for all 4 T2 Act Bosses with articulated 3-frame animation poses baked automatically at load time. |
| **Grand Sovereign Bullion (`boss_vault_king`) & Radio Portrait** | Hand-painted 3-frame gilded vault-zeppelin boss sheet (`boss_vault_king_sheet_1797064028203.jpg`) + 1:1 portrait (`portrait_vault_king_1796478953312.jpg`) + layered phase/vault-door animations (`unitAnimations.ts`, `vaultKingBoss.ts`) | **A** | **Cat-Readability: `10/10`**. Opulent bullion-armored Persian warlord dirigible now animates live across 3 hand-painted poses (closed brass vault patrol / open bullion-spilling bay / snarling wide-open vault cannon barrage) paired with his expressive 1:1 radio portrait. |
| **Bounty Warrant & Craft Orb In-World Pickups** | 2 chroma-key painted 1:1 pickups (`loot_warrant_scroll_1796478953783.jpg`, `loot_craft_orb_1796478953223.jpg`) + glowing aura rings (`entitiesRenderer.ts`) | **A-** | Distinct crimson-sealed parchment scroll and crystalline brass-caged alchemical orb read clearly on busy Endless Dark backdrops with crisp procedural fallback; single static sprite cutouts without idle spin sheets. |
| **Craft Orb & Bounty Seal UI Icons (6 Orbs · 2 Contract Variants)** | Bespoke framed SVGs (`CraftOrbIcon.tsx`, `BountySealIcon.tsx`) across Map, Launch Bar, Bazaar, Hangar Forge, HUD & EndModal | **B+** | Distinct 1930s alchemical orb silhouettes (Socket Punch, Temper Forge, Flux Caliper, Gyro-Aligner gimbal, Rivet-Breaker Torch, Rivet-Seal Forge) and wax-sealed Bounty badges legible down to 16px; crisp vector emblems rather than painted raster plates. |
| **Hangar Forge Workbench Tab & Animated Anvil Stage** | Dedicated 3rd Hangar tab (`ForgeWorkbench.tsx`, `KeystoneRelicForgePanel.tsx`, `ForgeSparkBurst.tsx`) featuring prominent full-bleed painted 16:9 coal hearth & riveted brass anvil stage (`hangar_forge_stage_1796736711318.jpg`), open Craft Orb satchel, warm workshop Before → After cards, live Defense Grid simulation, and compositor-only hammer impact flash / shockwave ring / orb-tinted ember spark bursts & anvil recoil | **A** | Anvil & coal hearth read clearly as a centerpiece workshop stage with zero heavy box occlusion, and every Orb craft or Keystone Relic awakening fires tactile orb/solar-tinted spark streaks & anvil recoil (honoring `prefers-reduced-motion`). |
| **Hangar Ordnance Barrel, Weapon-Class & Maw Specialized Shelf, Biplane Defense Core & Wooden Supply Crates** | Painted workshop & plane assets (`hangar_workshop_backdrop_*`, `hangar_plane_mount_*`, `hangar_plane_defense_cutaway_*`, `hangar_crate_ordnance_*`, `weapon_class_{rotary_twin,flak_heavy,arc_rail}_*`, plus all 4 painted Maw Specialized plates `maw_chassis_{pocket_howitzer,thermal_igniter,blast_broadhead,ten_bore}_*`), dynamically sized single-row round sockets with component-colored rims, class-adaptive feathered bench mount (`OrdnanceChainBench.tsx`), pillar-colored core slots with golden synergy arcs, and unboxed oak shelf / cargo crate layouts | **A** | Eliminated uniform neon-blue borders, mounted Defense cubes inside an overhead painted biplane cutaway with integrated gauges, rendered spare items as painted wooden supply crates, wired all 4 bespoke Maw Specialized Chassis paintings into both the Armory Shelf and the Ordnance Bench mount, and matched overhead workshop lamp tints per weapon class. Remaining minor headroom: the 5 base standard chassis share 3 weapon-class paintings (`rotary_twin`, `flak_heavy`, `arc_rail`). |
| **Hangar Barnaby Mechanic Presence (3 Reactive Expressions)** | 3 painted 1:1 gouache mechanic portraits (`hangar_barnaby_mechanic_1796735333085.jpg`, `hangar_barnaby_forge_goggles_1796911246364.jpg`, `hangar_barnaby_proud_grin_1796911249065.jpg`) + reactive workshop banter (`BarnabyMechanicCorner.tsx`) | **A** | Expressive wrench-toting terrier in the workshop who now switches portrait expressions live—flipping down brass spark-goggles during Forge commits, beaming a proud grin on equips/synergies/awakening, and resting wrench-in-paw on idle or salvage—with mood-matched hearth/lamp rim glow. |
| **Tactile Game Buttons & Painted Cockpit Clipboard Chrome** | Beveled riveted brass/steel/crimson/arcane CSS button system (`.wh-btn-*` in `index.css`), unified across Hangar, Campaign Map, Launch Bar, Title Screen (`TitleScreen.tsx`), Flight Paused modal (`EndModal.tsx`), and dedicated Map Settings & Flight Log modal (`SettingsModal.tsx`) layered over vintage painted Cockpit Clipboard art (`ui_cockpit_clipboard_backdrop_1796911248774.jpg`) | **A-** | Unified physical brass/steel/crimson press feedback across every primary and secondary menu, plus rich painted leather-and-mahogany Cockpit Clipboard texture under high-contrast scrims in Settings & Flight Paused modals. |
| **Bounty Combat VFX & Vault-King Attacks (Coins, Bullion, Crosswind, Volatile, Ambush Baron)** | Pre-baked Canvas 2D stamps (`gold_coin`, `bullion_bar` in `sprites.ts`) + procedural wind-gust streaks, Volatile Elite nova blast rings & top-arena Ambush Baron harassment rig (`arenaRenderer.ts`, `hazardsRenderer.ts`, `projectilesRenderer.ts`) | **B** | Crisp high-contrast spinning coins, heavy bullion slabs, directional Crosswind wind streaks, telegraphed Volatile Elite death rings, and readable invulnerable Baron patrol banner; procedural Canvas craft rather than painted flipbook textures. |
| **Bounty & Craft Orb Audio Cues** | Synthesized WebAudio cues (`playWarrantDrop`, `playCraftOrbStrike`, `playCoinSpray`, `playBullionSlam` in `audio.ts`) | **B+** | Distinct brass wax-seal stamp, crystalline anvil-strike, clinking coin cascade, and heavy vault-door bullion thud; procedural WebAudio synth rather than recorded studio foley. |
| **Enemy Burning Flame VFX** | Multi-layered animated Canvas 2D heat haze, flickering orange-gold flame tongues & rising sparks over ignited hulls (`entitiesRenderer.ts`) | **B+** | Instantly readable flame silhouette licking visibly across burning enemies (scales count/size for mobs, elites, and bosses) so players can spot Burning targets for *Thermal Overpressure* at a glance; procedural Canvas flames rather than painted flipbook fire spritesheets. |
| **Enemy Armor Shell Rim, Riveted Armor Bar & Armor-Break Fracture VFX** | Riveted steel-silver mob/boss Armor Bars (`entitiesRenderer.ts`, `HudEncounterStrip.tsx`), traveling specular steel hull glint, amber-white fracture ring & metallic shatter burst (`ordnanceCombat.ts`) | **B+** | Cleanly distinguishes intact Endless Dark Armor Shells (`22%` DR) from the `3.5s` Armor-Broken (`+25%` vuln) burst window both on-canvas and in Boss HUD bars; procedural Canvas/CSS craft rather than painted cracked-armor plate overlays. |
| **Enemy Armor-Break Audio Foley** | Layered WebAudio sawtooth metallic clang + harmonic ring + bandpass shrapnel burst (`playArmorBreak` in `audio.ts`) | **B+** | Crisp, punchy metallic plate-shatter cue distinct from normal hit ticks and shield breaks; synthesized WebAudio foley rather than recorded studio metal impacts. |
| **Nyx Eclipse Sanctuary Ring/Sector, Invuln Aegis, Stagger Halo & Lunar Flank-Cleave VFX** | Layered Canvas 2D even-odd danger curtain, emerald-gold sanctuary border, inward guiding chevrons, non-hue-only `SAFE ZONE`/`SAFE SECTOR` labels, hex Eclipse Aegis, golden Stagger fracture halo & HUD indicators (`hazardsRenderer.ts`, `entitiesRenderer.ts`, `HudEncounterStrip.tsx`) | **B+** | High-contrast spatial readability during Nyx's 3s invulnerable Sanctuary setpieces and 2.8s `+35%` Stagger Punish window, plus crisp flank-cleave telegraphing against edge-campers; procedural Canvas/CSS craft rather than painted flipbook textures. |
| **Deep Endless Dark Swarmers — Void Mite (`void_mite`) & Eclipse Locust (`void_locust`)** | 2 painted chroma-key top-down gouache cat-swarmer sprites (`void_swarm_mite_1796648528835.jpg`, `void_locust_cat_v2_1796911940079.jpg`) + load-time 3-frame `swarm_buzz` wing/lunge keyframes (`endlessDarkSwarms.ts`) | **A** | **Cat-Readability: `9.5–10/10`** (Void Mite `9.5`, Eclipse Locust v2 `10`). Both deep Endless Dark swarm archetypes render bespoke painted feline gouache sprites with rapid 16Hz 3-frame buzz/lunge keyframes. |
| **Session 11 Audio Cues (Sanctuary Lock, Boss Stagger Break & Swarm Chitter)** | Synthesized WebAudio cues (`playSanctuaryLock`, `playBossStaggerBreak`, `playSwarmChitter` in `audio.ts`) | **B+** | Clear harmonic sanctuary chime, crunchy crystalline aegis-shatter cue signaling the `+35%` punish window, and clipped high-frequency swarm chitter on Depth 21+ flock arrivals; synthesized WebAudio rather than recorded studio stems. |
| **The Final Maw — Leviathan-Cat Charybdis, Trench Arena & Altar Backdrop** | Hand-painted 3-frame Leviathan sheet (`boss_maw_leviathan_sheet_1797064029407.jpg`) + 1:1 portrait (`portrait_charybdis_maw_1796833547109.jpg`) + painted 16:9 trench arena & Altar backdrop | **A** | **Cat-Readability: `9/10`**. Bioluminescent deep-trench teal-and-tarnished-brass 1930s gouache palette clearly separated from Endless Dark violet and Act 1–4 skies; Charybdis animates live across 3 hand-painted poses (closed-mouth abyssal patrol / blazing dorsal lantern & parting jaws / swung angler lure & wide gaping fanged chomp). |
| **Charybdis Lantern Notched Ring-Gates, Lateral Jaw-Snap Rails & Abyssal Shard Pickups** | Layered Canvas 2D glowing angler-lure anchors, notched expanding ring-gates with clear breach caps, serrated lateral jaw-clamp rails & faceted glowing Shard crystal pickups (`hazardsRenderer.ts`, `entitiesRenderer.ts`, `mawBoss.ts`) | **B+** | High-contrast teal/ivory breach notches and crimson jaw-rail lock telegraphs stay readable at 60fps with zero clutter; procedural Canvas geometry rather than painted sprite flipbooks. |
| **The Final Maw Refit Console, `3×4`/`4×4` Bulkhead Grid & Specialized Chassis Art** | Brass-and-teal 4-track Refit Ledger modal (`FinalMawModal.tsx`) over painted Altar backdrop, adaptive `3×4`/`4×4` Defense Bulkhead layout (`PowerCubeMatrix.tsx`), and 4 bespoke painted Specialized Chassis weapon plates (`maw_chassis_{pocket_howitzer,thermal_igniter,blast_broadhead,ten_bore}_*`) across Hangar & Ordnance Bench (`WeaponChassisRack.tsx`, `OrdnanceChainBench.tsx`, `ForgeWorkbench.tsx`) | **A-** | Clean scan-friendly 4-track Refit Ledger with Drop-Winch launch selector, Void Inversion / Celestial Compass staging, `1× Punched` badges, and bespoke 1930s gouache weapon plates for all 4 Maw Specialized Chassis. |
| **Session 12A Maw Audio Cues (Abyssal Sonar Ping, Maw Jaw-Snap & Shard Pickup)** | Synthesized WebAudio cues (`playMawSonarPing`, `playMawJawSnap`, `playMawShardPickup` in `audio.ts`) | **B+** | Resonant submarine-brass sonar ping for Lantern pulses, metallic crunching jaw-clamp snap, and crystalline chime for Shard pickups; synthesized WebAudio rather than recorded studio foley. |
| **The Eternal Light — Cathedral Sky Arena & Radiant Spire Map Backdrop** | Painted 16:9 1930s gouache stained-glass solar cathedral sky (`arena_eternal_light_cathedral_1796898496846.jpg`) & vertical 16:9 Radiant Spire map plate (`map_eternal_light_spire_1796898489753.jpg`) | **A** | High-contrast deep cerulean-slate cathedral interior with sunlit gilded stained-glass rafters keeps bright ivory-amber Prism Tripwires, Notched Halo-Mines, and crimson danger sightlines unmistakably readable while visually contrasting The Final Maw and Endless Dark. |
| **The Eternal Light Celestial Squadron & Pinnacle Boss — Arch-Seraph Solarius** | 3 celestial squadron sprites w/ load-time 3-frame articulated keyframes (`light_seraph_ragdoll_*`, `light_bastion_shorthair_*`, `light_oracle_birman_*`) + 3-frame overhead cathedral dreadnought sheet (`boss_solarius_sheet_1797043601129.jpg`) + dedicated 1:1 radio portrait (`portrait_solarius_light_1797043596528.jpg`) | **A** | **Cat-Readability: `9.5–10/10`**. Solarius animates across a 3-frame high-angle overhead cathedral-seraph dreadnought sheet paired with its own 1:1 painted portrait, and all 3 celestial escorts animate via state-driven 3-frame articulated keyframes (`wing_dive`, `shield_brace`, `mage_cast`). |
| **Eternal Light Hazards, 1-Slot Keystone Relic Icons, Spire Panel & Awakening Forge UI** | Layered Canvas 2D Prism Tripwires, Prism Relays, Notched Halo-Mines, Rotating Frontal Solar Shields (`hazardsRenderer.ts`, `entitiesRenderer.ts`), bespoke SVG `SolarSealIcon` & 13 `RelicIcon` emblems, `EternalLightSpirePanel.tsx`, and `KeystoneRelicForgePanel.tsx` | **B+** | Crisp geometric telegraphing (amber brass sightlines, emerald breach notches, 60fps prism beams) and calm brass-and-ivory Spire/Forge chrome; Relic icons remain clean bespoke vector emblems rather than individually painted raster plaques. |
| **Session 12B Eternal Light Audio Cues (Prism Lock, Halo-Mine Chime, Solar Seal & Relic Awaken)** | Synthesized WebAudio cues (`playPrismLock`, `playHaloMineChime`, `playSolarSealPickup`, `playRelicAwaken` in `audio.ts`) | **B+** | Crystalline cathedral chimes and resonant brass-bell awakening swells clearly distinguish Eternal Light encounters from abyssal Maw sonar cues; synthesized WebAudio rather than recorded acoustic bells/chimes. |

#### Enemy Cat-Recognizability Scorecard *(Audited 2026-12-11 · All 39 Feline Enemy/Boss Sprites ≥ 7.5/10)*
- **`10/10` (23 sprites)**: `tabby_scout`, `t2_tabby_scout` *(v2 repaint, was 3)*, `calico_bomber`, `siamese_sniper`, `treasure_cat`, `spider_skitter` *(v3 repaint, russet Bengal pouncer)*, `spider_weaver` *(v2 repaint, was 2; v1 flip removed)*, `spider_fang` *(v2 repaint, Siamese silk-rappel assassin)*, `magma_tortie`, `boss_ignis` *(v2 repaint, was 4.5)*, `hell_gargoyle` *(v2 repaint, was 5)*, `hell_warlock`, `boss_purrdition` *(v2 repaint, was 5)*, `void_sphynx`, `void_maine_coon`, `eldritch_mawcat` *(v2 repaint, was 5.5)*, `void_locust` *(v2 repaint, was 2.5)*, `boss_nyx_void`, `boss_nyx_awakened` *(v2 repaint)*, `boss_vault_king`, `light_seraph_ragdoll`, `light_bastion_shorthair`, `light_oracle_birman`.
- **`9–9.5/10` (13 sprites)**: `boss_zeppelin` (`9`), `t2_boss_zeppelin` (`9.5`, *v2 repaint*), `t2_boss_arachne` (`9`), `magma_lynx` (`9`), `magma_caracal` (`9.5`), `t2_boss_ignis` (`9.5`), `hell_imp` (`9`), `t2_boss_purrdition` (`9.5`), `void_tuxedo` (`9.5`), `void_mite` (`9.5`), `boss_nyx_ascendant` (`9.5`), `boss_maw_leviathan` (`9`), `boss_solarius_light` (`9.5`).
- **`7.5–8.5/10` (3 sprites)**: `boss_arachne` (`7.5`), `eldritch_ocular` (`7.5`), `t2_hell_gargoyle` (`7.5`).
- **`N/A` (Non-Cat Object)**: `baron_cracked_barge` (unmanned destructible treasure barge).

---

# Part III · Current Systems & Mechanical Rules

## 5. Ordnance Chain Architecture, Cadence & Overcharge

### 5.1 Weapon Chassis & Locked Slots
- **Chassis Tiers & High-iLvl Slot Scaling**: `Standard` → `Brass-Forged` → `Ace-Grade` → `Legendary` define base stat multipliers (`damageMult`, `cadenceMult`, `velocityMult`, `spreadDeg`, `overchargeBonus`), `0–3` contiguous leading locked innate modules (up to `4` locks on `9–10` slot Pinnacle frames, always keeping `>= 2` open trailing slots), and **iLvl-scaled slot budgets**:
  - `iLvl 1`: `3–7` slots (clean early onboarding; `3–4` common).
  - `iLvl 2`: `4–8` slots (`8` rare on Ace/Legendary).
  - `iLvl 3–4`: `4–9` slots (`9` rare Pinnacle roll on Ace/Legendary).
  - `iLvl 5+`: `5–10` slots (`9–10` rare Pinnacle rolls on Ace/Legendary; `MAX_WEAPON_SLOTS = 10`).
- **Starter & Drop Integrity**: Starter weapon is a 3-slot Open Frame (`Sopwith Twin-Rivet Mk.I`). Dropped weapons carry only their locked modules (never loose pre-attached gear) and never lock a modifier, multicast, or trigger without a valid following open slot or locked projectile (`+1` iLvl bonus validated by a 1,000-sample fuzzer across `iLvl 1–5+`).

### 5.2 Deterministic Left-to-Right Chain Compilation
- **Strict Forward Semantics**: Modifiers and multicasts strictly apply forward (never backward unless a future module explicitly sets `applyDirection: 'backward'`). Trailing modifiers never wrap around the weapon and add zero cooldown overhead.
- **Intervening Modifiers Before Triggers**: `[Proj 1] [Mod/Multicast...] [Trigger] [Proj 2]` attaches `Trigger` cleanly onto `Proj 1` while forwarding the intervening modifiers strictly onto `Proj 2`—with zero phantom mid-chain `Brass Primer` shots.
- **Payload Overload (v1.18.0, ADR `0015`)**: A triggered payload's combined boost (carrier shots × payload shots × damage × crit × forks) works in full up to 12×; anything beyond still helps, but less. Barrel shots are never affected, and the Dreadnought Ten-Bore overloads 1.5× later.
- **Parent-to-Child Multiplier Inheritance & Additive/Multiplicative Damage Formula**: Positive modifier `+Dmg%` bonuses (core positive damage mods + rolled bonus `+Dmg%` affixes) combine **additively** (`1 + Σ(+Dmg%)`), while negative/trade-off modifiers (`<1.0×` such as *Twin Barrel* `0.80×`, *Triple Fan* `0.70×`, *6-Way Nova* `0.48×`, *Piercing Tip* `0.96×`, *Ricochet Rim* `0.95×`) apply as **true multiplicative penalties** that never soften with Item Level. Every projectile carries its accumulated `chainDamageMult` into triggered children (`child.chainDamageMult = parent.chainDamageMult × triggerMult × (1 + ΣchildPosDmg%) × ΠchildPenaltyMults`), capped at `MAX_CHAIN_DEPTH = 3`. Chassis `baseStats.damageMult` applies cleanly **once** per projectile (never double-compounded).
- **Unified Weapon Cadence & Trigger Drag**: Each compiled cast block computes its own `castInterval` from the projectile's base cast time, modifier rate multipliers, and weapon `cadenceMult` (`0.065s` floor; Napalm raw floor `0.38s`, Magneto-Snare `0.26s`, Clockwork Sky-Mine `0.24s`). Triggered heavy child payloads contribute `55%` of their excess cast time above `0.20s` as **trigger cast-time drag** onto the parent block, keeping fast primers from bypassing slow heavy-payload cast times for free.

### 5.3 Overcharge Compression (60fps "Controlled Game-Breaking")
- The simulation enforces fixed zero-GC object pools (`2,000` player bullets, `140` max player spawns/frame, `24` Napalm fire zones, `6` Magneto-Snare vortices, and `18` active hovering Sky-Mines).
- When a deep multicast/trigger cascade exceeds either the per-frame spawn budget or active pool, **Overcharge Compression** kicks in automatically instead of dropping damage or tanking FPS:
  - Remaining requested projectiles are compressed into the available budget (or folded into an active nearby projectile) with full damage preserved **plus** the chassis' `overchargeBonus`.
  - Compressed shots visually ignite in **emerald Overcharge** (scaling up to level 4), rewarding players for pushing wild cascades while locking 60fps performance.

### 5.4 Canonical Ordnance Catalog (9 Projectiles · 5 Triggers · 9 Modifiers · 3 Multicasts)

| Code | Projectile | Signature Role & Guardrail |
| --- | --- | --- |
| `RVT` | **Rivet Bolt** | Accelerating precision slug (`+18%` speed over `0.35s`, `1.8°` spread) with `22%` Deadeye Crit (`1.65×` dmg). Single-target & crit-trigger primer backbone. |
| `FLK` | **Flak Canister** | Proximity-fused airburst shell (`34px` fuse, `68px` radial blast) spraying `4` short-range non-triggering shrapnel splinters (`30%` dmg each). |
| `FLR` | **Incendiary Flare** | Fast flare applying non-stacking **Ignite** (`3.0s`, `55%` hit dmg/s; strongest burn wins & refreshes) + `+20%` Flare-Up bonus vs. burning targets. |
| `ARC` | **Arc Spark** | Ultra-fast magneto-bolt chaining jagged lightning to `2` nearby cats (`145px`, `0.75×` falloff, non-triggering) or `+15%` Static Overload vs. lone targets. |
| `SAW` | **Sawtooth Disc** | Piercing ricochet blade (`1` pierce, `2` wall bounces, `1.75s` life, `0.56×` rate) clearing enemy hit-lock per bounce and ramping `+32%` dmg + `+10%` speed per bounce (max `2` stacks). |
| `NAP` | **Napalm Canister** | Heavy fuel drum bursting into a lingering fire zone (`3.0s`, `0.25s` ticks, soft-capped at `115px` radius) with **dampened overlap** `min(top1 × 1.45, top1 + top2 × 0.30 + top3 × 0.15)`. |
| `GLV` | **Gyro-Glaive** | Returning brass boomerang (`2` pierce) decelerating to apex (`0.56s`), clearing hit-lock **once**, and reversing back for **`+25%` Return Cut** damage. |
| `MNE` | **Clockwork Sky-Mine** | Hovering proximity mine (`0.42s` arm delay, `3.6s` fuse, `48px` sensor, `76px` blast). Hard-capped at `18` live mines (oldest auto-detonates cleanly); proximity rings render strictly on the under-layer. |
| `VTX` | **Magneto-Snare** | Gravity grouping orb deploying a compact `58px` magnetic vortex (`2.4s`, gentle `52 px/s` pull, `0.30s` shock ticks, max `6` active) whose AoE scales with diminishing returns (cap `112px`), dealing **`+30%` Boss Crush Pulse** (dampened `1.45×` overlap) on the under-layer. |

**Triggers (6)**: `On Hit` (`HIT→`, `0.90×`, `+0.045s`), `0.45s Fuse` (`FUSE→`, `1.00×`, `+0.05s`), `On Kill` (`KILL→`, `2.15×`, `+0.04s`, max 3/shot), `On Crit` (`CRT→`, `2.35×`, `+0.03s`), `On Expire` (`EXP→`, `1.18×`, `+0.05s`), and `On Bounce` (`BNC→`, `1.32×`, `+0.035s`, max 2/shot).

**Modifiers & Multicasts**: `Heavy Payload` (`HVY`), `Rapid Fire` (`RPD`), `Piercing Fin` (`PRC`, `0.96×`), `Ricochet Rim` (`BNC`, `0.95×`), `Homing Gyro` (`HOM`, gentle `~22°` stackable turn cap + `+10%` speed + `+8%` crit), `Deadeye Lens` (`CRT`), `Sniper Choke` (`CHK`), `Heavy Drift` (`DRF`), `Splitting Fork` (`FRK`), `Thermal Overpressure` (`OVP`), plus `Twin Barrel` (`2×`, `0.80×`), `Triple Fan` (`3×`, `0.70×`), and `6-Way Nova` (`6×`, `0.48×`, `+0.18s`).

---

## 6. Airframe Defense Architecture (Path of Exile-Inspired)

- **Three Defense Pillars + Scalable Hull (Hard Caps Strictly `< 100%`)**:
  - **Hull HP**: `100` base Hull HP, scaling via Hull cubes, synergies, and relics. A zero-cube Wave 1 pilot survives `>= 6` Tabby Scout hits (`7.1` hits) so pure dodging works early.
  - **Armor**: PoE hit-size diminishing-returns formula `clamp(armor / (armor + 8 × dmg), 0, cap)` (`85%` base cap, `90%` with *Ironclad Bulwark*). Crushes rapid light pellets; scales cleanly against heavy sniper/boss hits.
  - **Evasion**: PoE deterministic entropy counter `clamp(evasion / (evasion + accuracy), 0, cap)` (`80%` base cap, `85%` with *Ghostwing Gyroscope*). Eliminates unlucky multi-hit streaks while guaranteeing hits eventually land.
  - **Energy Shield**: Regenerating HP buffer absorbing post-Armor hits first, beginning recharge at `16%/s` base after `3.8s` out of fire (`1.0s` minimum floor).
- **Zero-Start Progression + Opt-In Test Kit**: Standard sorties begin with `0` Power Cubes and `0` Relics. Preflight offers a non-default `Test Kit` toggle (pre-loaded with `iLvl 3` showcase cubes) for sandbox testing.
- **Extensible Power Cube Matrix (`rows × cols`, currently `3×3`, validated up to `4×4`)**:
  - **Cube-Owned Spatial Synergies**: No hidden global board rules—synergy traits belong directly to dropped Power Cubes (`25%` Standard → `85%` Legendary roll chance across 12 grid-size-agnostic spatial traits) and glow gold when active.
  - **High-Output Plain Cubes**: Cubes rolling *without* a synergy trait gain `+25%` stronger raw base stats, ensuring placement-free or mono-stat builds stay genuinely competitive (`A` tier) alongside spatial puzzle grids.
- **Defensive Relics (Tabled — See `BACKLOG.md`)**: Relics are currently disabled in live drops (`BOSS_RELIC_DROP_CHANCE = 0`) and hidden from Defense Bay UI pending a single-slot endgame rework with proper Act scaling (existing save schemas remain intact).

---

## 7. Campaign Act Levels, Item Levels & Tightened Loot Economy

### 7.1 10× Act Level Bands, Stepped Stages & Gear-Up Curve
Each Campaign Act spans a 10-level band (`Act 1 = Lv 1–10`, `Act 2 = Lv 11–20`, `Act 3 = Lv 21–30`, …) with its four stages stepping smoothly at fixed offsets `+1, +4, +7, +10`:

| Act / Tier | Stage Area Levels | Scaling Across Act vs. Lv 1 (HP / Dmg & Acc) | Design Role |
| --- | --- | --- | --- |
| **Act 1 (`1-1`..`1-4`)** | **Lv 1, 4, 7, 10** | `1.00× → 2.13×` / `1.00× → 1.51×` | Gradual early onboarding through Lv 10 Baron von Whiskers; starter kit + Act 1 upgrades win cleanly. |
| **Act 2 (`2-1`..`2-4`)** | **Lv 11, 14, 17, 20** | `2.32× → 4.95×` / `1.58× → 2.38×` | Mid-early ramp; Act 1 gear clears early caverns while Lv 20 Arachne rewards Act 2 4-slot & Lv 14–17 drops. |
| **Act 3 (`3-1`..`3-4`)** | **Lv 21, 24, 27, 30** | `5.38× → 11.48×` / `2.50× → 3.77×` | True gear-up gate; leftover `iLvl 1` builds fail decisively and demand Act 2/3 weapons, modules & cubes. |
| **Act 5 (`5-1`..`5-4`)** | **Lv 41, 44, 47, 50** | `28.97× → 61.81×` / `6.23× → 9.41×` | Unmitigated hulls are 1-shot by heavies; demands deep synergy grids, high-slot chains, and clean dodging. |

- **Strict Weapon iLvl Cap**: Every dropped Weapon Chassis strictly obeys `weapon.itemLevel <= monster.level` across **all** drop sources (regular mobs, elites, Minibosses, Act Bosses, Treasure Cat, and Wave Event bonus caches). Weapon slot brackets unlock cleanly by Act band (`Lv 1–10: 3s`, `Lv 11–20: 3–4s`, `Lv 21–30: 4–5s`, `Lv 31–40: 5–6s`, `Lv 41–50: 6–7s`, `Lv 51–60: 7–8s`, `Lv 61+: 8–10s`).
- **Continuous Per-Level Scaling**: `HP = 2.32^((Lv - 1)/10)`, `Damage = 1.58^((Lv - 1)/10)`, `Accuracy = 1.58^((Lv - 1)/10)` (with mob and Act Boss baselines calibrated for smooth intra-Act progression and fair finale climaxes).
- **Item Power Ladder**:
  - Rarity multipliers: `Standard (1.00×)` → `Brass-Forged (1.14×)` → `Ace-Grade (1.30×)` → `Legendary (1.48×)` (`~14%` per step).
  - Item Level compounds at `+3.2%` per level (`1.032^(iLvl - 1)`, `~+37%` per 10 levels), with strictly monotonic sub-linear scaling (`power^0.30` on soft caps, `power^0.46` on ordnance modifiers) and floored cooldown scaling (`>= 0.72×`) so `iLvl (L+5, R) > iLvl (L, R+1) > iLvl (L, R)` and `iLvl (L+1, R) > iLvl (L, R)` hold deterministically across all 39 scalable archetypes.

### 7.2 Tightened Campaign Loot Economy (~1–2 Drops per Stage Total)
Across an average Campaign stage (~20–26 regular mobs, 1–2 elites, plus a Miniboss or Act Boss finale), pilots average **`~1.4–1.8` gear drops total** (strictly targeting `1–2` drops/stage), with **Modules (~53% avg) > Power Cubes (~32.5% avg) > Weapon Chassis (~14.5% avg)** and 4-drop Trigger drought protection so Ordnance chains stay exciting without weapon bloat:
- **Legendary (`mythic`) Tier Tabled**: Natural drop weights for `mythic` are currently `0%` across all sources (Ace-Grade is the current ceiling; see `BACKLOG.md` for planned unique-effect Legendary rework).
- **Stage 1-1 Scripted Onboarding Drops**: Wave 1 of Stage 1-1 drops a guaranteed `iLvl 1` *On Hit* trigger crate that auto-equips into Slot 1 on pickup (`Rivet Bolt → On Hit → Arc Spark`, displacing *On Kill* to cargo), and the first-ever clear of Stage 1-1 awards a guaranteed `iLvl 1` Standard *Flak Canister* via `recordStageClear` so the first Hangar visit always has a clean, deterministic DPS-positive upgrade to slot without breaking the 3-slot `On Hit` chain (see `docs/decisions/0010-first-flight-onboarding.md`).
- **Regular Squadron**: `1.8%` Tabby / `2.0%` Spider Skitter / `2.2%` Siamese & Fang / `2.4%` Calico & Weaver (`78%` Standard / `20%` Brass / `2%` Ace).
- **Elite Aces**: `12%` base drop chance (`28%` Standard / `54%` Brass / `18%` Ace).
- **Per-Stage Non-Finale Diminishing Returns**: Non-finale drops inside a stage throttle smoothly (`1.0×` for 1st drop → `0.35×` for 2nd → `0.08×` for 3rd+) so dense waves never flood the screen with crates.
- **Minibosses**: **1 guaranteed primary drop** (`0` bonus gear roll; weapons strictly capped at `monster.level`, modules/cubes `25%` chance for `+1 iLvl`).
- **Act Bosses**: **1 guaranteed primary drop** (`28%` Brass / `72%` Ace) + **`34%` chance for a 2nd bonus drop** (weapons strictly capped at `monster.level`; modules/cubes have a `45%` chase roll into the upper half of the **next Act** at `+5` to `+9 iLvl`—e.g., `iLvl 15–19` from Lv 10 Act 1 Boss, `iLvl 25–29` from Lv 20 Act 2 Boss).

---

## 8. Sky Events (Wave Modifiers) Design Rules

Sky Events inject occasional mid-stage tactical variety, spatial pressure, and crisp risk-reward payoffs without turning every wave into modifier soup.

### 8.1 Pacing, Act Unlocks & Strict Max-1-Per-Stage Rule
- **Act 1 is clean**: Sky Events are disabled throughout Act 1 so early campaign onboarding stays focused on enemy patterns and core ordnance chains.
- **Progressive Act Unlocks (Act 2+)**: Act 2 unlocks *Hold the Line* and *Treasure Cat*; Act 3 unlocks *Ace Squadron* and *Flak Barrage*; Act 4+ unlocks the full roster including *360° Swarm*.
- **Strict Max 1 Per Stage**: A stage may **never** trigger more than **1 Sky Event total** (`stageModifierTriggered` latch). Once an event fires on any wave of a stage, all subsequent waves in that stage roll cleanly.
- **Boss / Finale Waves are always pure**: Boss Dreadnoughts and Miniboss finales stand on their own without stacked modifier clutter.
- **Trigger Cadence**: Eligible non-finale waves in Act 2+ roll an **`18%`** chance to trigger an unlocked Sky Event (`~32–36%` of multi-wave stages contain one event), never repeating the previous event back-to-back.

### 8.2 Shipped Sky Events Roster

| Sky Event | Tactical Twist | Risk / Intensity | Loot Payoff |
| --- | --- | --- | --- |
| **Hold the Line** | Stay inside an airspace compass beacon for `18s` cumulative hold time (`3` escalating intensity tiers). | Escalating reinforcements + guaranteed Tier-3 Elite. | `+40%` wave drop chance, `0.32` luck boost, `1` guaranteed Brass+ cache on 100%. |
| **Treasure Cat** | Intercept the crossing **Gilded Persian** before it drifts off-screen. | `+25%` enemy count, faster spawns. | Guaranteed Ace+ primary + 50% Brass+ second spoil + boosted Relic roll (weapons strictly capped at `monster.level`). |
| **360° Swarm** | Hostiles flank from all 4 edges with `0.9s` advance chevrons & `>= 220px` player buffer. | `+30%` enemy count, brisker cadence (`0.82×` delay). | `+50%` wave drop chance, `0.35` luck boost, `1` guaranteed Brass+ cache. |
| **Ace Squadron** | Multiple veteran Elite Aces (`2` on early waves, `3` on late waves) hunt in formation. | Higher burst damage & accuracy pressure. | Extra Elite drops, `+25%` wave drop chance, `0.30` luck boost. |
| **Flak Barrage** | Anti-air artillery brackets the arena with `2–3` telegraphed blast rings (`1.55s` fuse). | Spatial denial + Calico-tier blast damage. | `+55%` wave drop chance, `0.40` luck boost, `1` guaranteed Brass+ cache. |

### 8.3 Non-Punitive vs. Punitive Modifier Separation
- **Standard Sky Events are non-punitive**: Leaving the *Hold the Line* beacon pauses charge cleanly rather than draining it; letting the *Treasure Cat* escape simply forfeits its spoils without spawning penalty waves.
- **Punitive / Decay Rules Belong to Separate Modifiers**: High-stakes fail-state mechanics (such as decaying capture progress, hull-drain storms, or bounty-escape ambushes) must always be designed as **distinct, explicitly telegraphed Sky Events** with commensurately higher loot payoffs—never hidden inside baseline events.

---

# Part IV · Governance, Extensibility & Future Vision

## 9. New-Content Fitness Gate (Balance & Weird-Interaction Checklist)

Because *Winghound*'s combinatory weapon chain and spatial defense grid multiply in complexity with every new piece, **every new projectile, modifier, trigger, chassis, cube trait, relic, enemy, or Sky Event must pass this 5-step gate before shipping**:

1. **Distinct Role & Non-Overlap Check**
   - What build archetype, tactical problem, or encounter shape does this unlock that existing items do not?
   - Does it create a genuine *trade-off* (cast speed vs. area, single-target vs. swarm, risk vs. payoff) rather than strictly power-creeping an existing staple?
2. **Weird-Interaction Audit (Combinatory Stress Test)**
   - **Chain & Trigger Edge Cases**: Test with `[6-Way Nova]`, `[Tri-Fan]`, `[Heavy Payload]`, `[Pierce]`, `[Bounce]`, and nested `Depth 0 → 1 → 2` triggers (`On-Hit`, `On-Kill`, `Delayed Fuse`). Does a fast primer let a slow nuke bypass cast-time drag? Does an infinite loop or exponential `O(N²)` hit explosion occur?
   - **Single-Target vs. Swarm Split**: If it has AoE, pierce, bounce, or DoT, verify it cannot collapse both Boss DPS and Swarm Clear into one unbeatable staple (apply overlap dampening or non-stacking rules where appropriate).
   - **Overcharge & 60fps Stress**: Verify peak multicast + trigger combinations stay smoothly within the `2,000` bullet pool / `140` per-frame spawn cap and degrade gracefully into Overcharge Compression.
   - **Defense & Hard-Cap Integrity**: Confirm no new Relic or Cube synergy can push Armor or Evasion to `100%`, bypass entropy, or create infinite invulnerability loops.
   - **Locked-Slot Legality**: Confirm dropped chassis generation never creates dead/illegal locked combinations.
3. **Automated Balance Lab & Playtest Telemetry (`npm run balance` + `npm run playtest`)**
   - Run `npm run balance` to execute all regression invariants and regenerate `BALANCE_REPORT.md`.
   - Run `npm run playtest` (zero-cost local headless 60Hz simulator using the canonical `human_avg` handicapped pilot profile) with explicit cutoff goals (`--acts`, `--max-stages`, `--max-deaths`, `--max-sim-sec`) to verify live pacing, drops per stage, strict weapon `iLvl` caps, max-1 wave event adherence, and the Act 3 gear-up curve (`--gear=ilvl1_carry` vs `--gear=act_matched_b`). Every completed stage immediately appends to `.ndjson` and rewrites `.summary.md` so feedback remains usable even if a run stops early.
   - Human playtests can also export matching Markdown/JSON session telemetry directly from the Campaign Map's `Dev / Reset` drawer.
   - **Standing AI Tool Maintenance & Skill Self-Audit Rule**: *Whenever combat mechanics, enemies, loot economy, wave events, or progression systems change, bump `Game Balance Version` above and follow `skills/winghound-balance-testing/SKILL.md` (including its `>= 3` version self-audit rule) to verify whether the skill, `scripts/playtest.ts`, `scripts/balance.ts`, and `PlaytestStageRecord` (`src/game/playtestTypes.ts`) should be extended so automated feedback stays faithful to the real game.*
   - Add at least one new regression invariant for any brand-new mechanic (e.g., a new damage-over-time rule, trigger condition, or defense cap interaction).
   - Review the **Balance Alerts** section (Overcharge saturation, dominant staple frequency, and unused module rates) so new content narrows—not widens—meta skew.
4. **Critter Identity, Visual Readability & Asset Quality Gate**
   - Units pass the 70/30 critter-first silhouette test, 1930s gouache + dark ink style, top-down orientation contract, and zero-green chroma-key isolation rule.
   - Friendly AoEs and Sky Event indicators render strictly on under-layers beneath enemies and enemy bullets, and respect the outline toggle and player-shot opacity slider.
   - **Mandatory Asset Quality Register Update**: Extend or update [Section 4.4 · Living Asset Quality Register](#44-living-asset-quality-register-mandatory-honest-evaluation) with an honest `A–D` quality evaluation and candid gap notes for every new or modified visual/audio asset introduced by the feature.
5. **Loot Economy Alignment**
   - Verify the addition preserves the `~1–2` drops per campaign stage cadence, enforces `weapon.itemLevel <= monster.level` on every drop path, honors max 1 Sky Event per stage, and maintains Boss-only Relic scarcity (`<= 10%`).

---

## 10. Pluggable Architecture & Extension Seams

The codebase is structured around explicit, data-driven registries so future content plugs in without modifying core simulation loops or UI shells:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       WINGHOUND EXTENSION SEAMS                         │
├───────────────────────┬────────────────────────┬────────────────────────┤
│  BIOMES / ACTS        │  ENEMIES & BOSSES      │  SKY EVENTS            │
│  (biomes.ts)          │  (enemyRegistry.ts)    │  (waveModifiers.ts)    │
│  • Sky palette & fog  │  • Spawn & scaling     │  • Wave setup & queue  │
│  • Wave roster picker │  • AI & boss phases    │  • Per-frame hazards   │
│  • Boss cadence/name  │  • Death / spoils hook │  • Clear-blocking flag │
│  • Banner copy        │  • Sprite & fallback   │  • HUD & under-layer   │
├───────────────────────┴────────────────────────┴────────────────────────┤
│  ORDNANCE & DEFENSE COMPILERS                                           │
│  • catalog.ts + chainCompiler.ts + ordnanceCombat.ts (projectiles/mods) │
│  • defenseCatalog.ts + defenseCompiler.ts (N×M cube grids & relics)     │
│  • progression.ts (act level math, scaling curves & drop tables)        │
├─────────────────────────────────────────────────────────────────────────┤
│  VERIFICATION & PLAYTEST HARNESS                                        │
│  • balanceAnalyzer.ts + scripts/balance.ts (npm run balance invariants) │
│  • playtestTypes.ts + scripts/playtest.ts (npm run playtest 60Hz bot)   │
│  • usePlaytestLogger.ts (in-game human telemetry export)                │
└─────────────────────────────────────────────────────────────────────────┘
```

- **Adding a Campaign Arc / Biome**: Register a new `BiomeActConfig` in `BIOME_ACT_REGISTRY` defining its calm 60%-budget sky stops, cloud RGBs, wave roster weights, cadence curves, and signature Boss Dreadnought.
- **Adding a Cat Enemy or Boss**: Register a new `EnemyArchetypeHandler` in `ENEMY_ARCHETYPES`, add its base HP in `progression.ts` and attack profile in `defenseCompiler.ts`, and drop in its downward-facing chroma-key sprite. Bosses are also listed once in `enemies/enemyMeta.ts` (`BOSS_KINDS`, `BOSS_DISPLAY_NAMES`); use `isBossKind()` instead of hand-written OR-lists (a registry test keeps it in sync with `handler.isBoss`).
- **360° Arena Spawning & Positioning**: Regular enemies spawn through `initStandardEdgeSpawn(world, edge, forcedPos, legacyTopTargetY)` and hover around `pickStandoffPoint()` anchors; movement clamps use `clampArenaX/Y` and fire gates use `isInsideArena`, all from `engine/spawnDirector.ts` and all `arenaBounds`-aware. Never clamp to `WORLD_W/H` or cap a regular unit to the top half; never spawn a firing unit without going through the warning pipeline.
- **Enemy Removal**: Never splice `world.enemies` inside a loop. Mark `e.pendingRemoval = true` (or go through `handleEnemyDeath`); `compactEnemies(world)` removes flagged units at the end of the tick. Use `countLiveEnemies` for counts inside a tick.
- **Adding a Sky Event**: Add metadata to `WAVE_MODIFIERS` and register one self-contained `WaveModifierHandler` in `WAVE_MODIFIER_HANDLERS` (handling setup, edge selection, per-frame hazards, HUD state, and under-layer rendering).
- **Adding Projectiles, Modifiers, Triggers, Cubes, or Relics**: Declare blueprints in `catalog.ts` / `defenseCatalog.ts`, wire runtime effects in `ordnanceCombat.ts` / `defenseCompiler.ts`, lock down invariants in `balanceAnalyzer.ts` / `scripts/balance.ts`, and verify `scripts/playtest.ts` models any new player/enemy behavior faithfully.

---

## 11. Future Vision: Story Arcs, Meta-Progression & Endgame iLvl

This section captures *Winghound*'s long-term product direction. Where final mechanics are not yet locked, each pillar lays out **hard design principles**, **candidate options**, and **open design questions** to guide future prototyping without prematurely constraining iteration.

### 11.1 Story Arc Campaign: iLvl Progression, Target Farms & Staged Unlocks
Long-term, *Winghound* splits into two distinct ways to fly: a structured **Story Arc Campaign** with escalating skies, repeatable target farms, and progressive item unlocks—and **Endless Escalation**, which keeps the full catalog unlocked from the first wave as a pure theorycrafting sandbox.

- **Design Principles**:
  - **Every Story Act is a distinct iLvl rung and mechanical chapter**: Advancing across Acts climbs the Boss-Tier Item Level ladder (`Act I → iLvl 1`, `Act II → iLvl 2`, `Act III → iLvl 3`, …), pairing each tier with a calm 60%-budget biome palette, 1–2 signature cat breeds, arc-flavored Sky Events, and a bespoke multi-phase Boss Dreadnought.
  - **Intentional walls backed by repeatable target farms**: Players should expect to hit genuine difficulty walls between Acts and **intentionally replay earlier Acts, Bosses, or Sky Events** to target-farm missing chassis archetypes, higher-rarity synergy cubes, or Boss-specific Relics before pushing onward.
  - **Staged Item Unlocks in Story Mode**: Not every weapon chassis, projectile, modifier, trigger, cube synergy, or Relic should be available on Wave 1 of the Story Campaign. Gating deeper combinatory toys behind Act clears, Boss defeats, and campaign milestones keeps early Hangar choices legible and makes every new Act feel like a fresh toolbox expansion.
  - **Endless Mode stays fully unlocked**: In Endless, **all weapons, projectiles, modifiers, triggers, cubes, and Relics are unlocked from the start**, preserving an unrestricted high-ceiling theorycrafting playground without forcing veterans to re-unlock staples.

| Story Act | Sky Biome & Feline Threat | iLvl Band | Staged Unlock Additions (Candidate) | Target-Farm Focus |
| --- | --- | --- | --- | --- |
| **Act I · Twilight Airspace** *(Shipped)* | Dusk cobalt-plum sky; Tabby, Calico, Siamese; **Baron von Whiskers** | `iLvl 1` | Core chassis (`3–5` slots), `RVT`, `FLK`, `FLR`, basic modifiers, `On-Hit` trigger, `3×3` cube matrix, starter Relics | Reliable starter chassis, Armor/Hull cubes, Baron's flagship Relics |
| **Act II · Dawn Foundry Skies** *(Planned)* | Warm amber cloudsea; *Sphynx Interceptors*, *Scottish Fold Mortars*; Industrial Carrier Boss | `iLvl 2` | `SAW`, `ARC`, `Multi-Fan` / `Bounce` / `Pierce` modifiers, `Delayed Fuse` trigger, mid-tier `5–6` slot chassis | Ricochet & chain-lightning modules, Evasion/Shield cubes, Carrier Relics |
| **Act III · Stormfront Alpine Peaks** *(Planned)* | Slate storm skies & wind/lightning Sky Events; *Maine Coon Carriers*, *Tuxedo Duelists*; Storm Dreadnought | `iLvl 3` | `NAP`, `6-Way Nova`, `On-Kill` trigger, rare `7–8` slot frames, `4×4` grid expansion milestone, high-risk punitive Sky Events | High-slot Legendary chassis, AoE/trigger capstone combos, Storm Boss Relics |
| **Act IV+ · Imperial Cat-Capital** *(Planned)* | High-altitude crimson aurora; elite combined arms & multi-stage Armada Flagship | `iLvl 4+` | Pinnacle chassis archetypes, double-modifier Sky Events, chase Relics | Pinnacle target farms & Endgame transition |

- **Candidate Target-Farm Structures**:
  - *Option A — Sortie Flight Map*: A world map showing unlocked Story Acts, each listing its `iLvl` tier, Boss Dreadnought, weighted drop tags (e.g., "Higher Sawtooth & Evasion drop weight"), and Boss-specific Relic pool so players can deliberately pick where to grind.
  - *Option B — Act Checkpoints + Boss Rematch Contracts*: Repeating an Act replays its 5-wave arc for full loot & Sky Events, while defeating an Act Boss unlocks a tighter high-risk Boss Rematch sortie for focused Relic farming.
  - *Option C — Curated Sky Event Bounties*: Optional pre-flight toggles that guarantee a chosen Sky Event (like *Treasure Cat* or *Ace Squadron*) on an Act replay in exchange for heightened wave intensity.
- **Open Questions**:
  - Once an item archetype is unlocked in Story Mode (e.g., *Sawtooth Disc* in Act II), should it enter the global drop pool of all Acts (including Act I replays) or stay weighted toward Act II+ to keep each Act's target-farm identity sharp?
  - Should Story unlocks be tied strictly to **Boss kills / Act clears**, or also include optional **achievement milestones** (e.g., securing a *Hold the Line* beacon or downing a *Gilded Persian*)?
  - How much of an Act's locked drop table should be previewed in the Hangar/Codex so players know *what* they are farming toward without spoiling late-game surprises?

### 11.2 Meta-Progression (Principles, Candidate Options & Open Questions)
Meta-progression is a deliberate optional layer—worth introducing if it deepens the Story Arc loop and makes wall-farming feel rewarding without eroding core combat tension or physical loot risk.

- **Design Principles**:
  - **Never trivialize physical loot or intentional grind**: Permanent upgrades must never turn early waves into an autopilot stomp or make mid-sortie crates irrelevant.
  - **Prefer horizontal breadth, unlocks, and structural capacity over raw flat DPS bloat**: Expanding *what* a pilot can theorycraft (`4×4` cube grids, new chassis classes, unlocked modifiers, target-farm contracts) ages far better than `+5% damage` stat trees.
  - **Preserve replayable tension**: Even with full meta-unlocks, breaking into a new Story Act or deep Endless Tier must still demand sharp ordnance chains, active PoE defense layering, and clean dodging.
- **Candidate Options**:
  - *Option A — Persistent ARPG Hangar & Stash*: Story pilots keep collected weapons, modules, Power Cubes, and Relics between sorties, iteratively refining their loadout across repeatable target farms to crack the next Act Boss.
  - *Option B — Structural Airframe Hub (Roguelite-Lite)*: Sorties remain self-contained gear runs, while salvaged brass (earned even on failed attempts) funds permanent structural unlocks—Story catalog unlocks, `3×3 → 3×4 → 4×4` Power Cube matrix expansion, extra Hangar loadout slots, or alternate starter frames.
  - *Option C — Hybrid Story Stash + Fresh Endless Runs*: Story Mode uses a persistent Hangar stash with staged unlocks and Act target farms, while Endless Mode runs as a fresh zero-start roguelite with the entire catalog unlocked from Wave 1.
- **Open Questions**:
  - Does *Winghound*'s Story Campaign feel best with a **persistent ARPG stash** (Option A/C) where repeated Act farms directly build your Hangar, or as **session-reset runs** with structural meta-unlocks (Option B)?
  - How should **failed sorties** reward time invested (e.g., keeping collected crates up to the wave reached, earning salvage toward unlocks, or keeping Boss drops only) so hitting a tough phase feels motivating rather than punishing?
  - Should meta-progression unlock **QoL/agency levers** (like pinning 1 preferred Sky Event or rerolling a single locked chassis slot) rather than raw stats?

### 11.3 Endgame Item Level Handling *(Open Design Question)*
Item Level (`+20%/Lv`) has a clear mission across the Story Campaign: gently nudging pilots off comfortable builds to experiment with higher-`iLvl` chassis, different locked-slot puzzles, and newly unlocked modules. In deep endgame—once a player has assembled a beloved 8-slot Legendary chain or perfected a `4×4` cube grid—pure infinite `iLvl` replacement creates a classic ARPG tension that remains intentionally open for future iteration.

- **Design Principles**:
  - **Keep early/mid-campaign churn alive**: Higher Acts must meaningfully reward trying new drops instead of carrying one Wave 1 weapon through the entire Story.
  - **Protect endgame combo attachment**: Once players invest deep grind into rare 8-slot chassis or intricate synergies, endgame shouldn't force them to constantly trash joy-sparking combos for blander stat sticks.
  - **Keep loot drops exciting**: High-tier drops must always have a clear use—either as direct upgrades, build-around catalysts, or upgrade fuel.
- **Candidate Options**:
  - *Option A — Pinnacle `iLvl` Soft Cap + Horizontal Endgame Chase*: Story & Endgame `iLvl` caps at a clean pinnacle tier (e.g., `iLvl 5` or `iLvl 8`), after which endgame chase shifts to perfecting 8-slot locked-module rolls, `4×4` spatial synergy puzzles, rare Boss Relics, and high-risk/punitive Sky Events.
  - *Option B — Costly Hangar Infusion / Reforge Sink*: Allow pilots to sacrifice a higher-`iLvl` drop (plus target-farmed salvage) to raise the `iLvl` of an older beloved chassis or module—keeping new high-`iLvl` drops valuable while rescuing dream theorycrafted builds.
  - *Option C — Wide Pinnacle Tier Breakpoints*: New `iLvl` brackets step up only at major Story Act or deep Endless milestones (e.g., every 10–15 waves after the Story finale) rather than every 5 waves, giving pilots long stretches to enjoy and refine each build before the next churn wave.
  - *Option D — Endless Prestige Ladder with Flattening `iLvl` Slope*: Past a pinnacle `iLvl`, enemy HP/damage keep climbing for leaderboard prestige while item power curves flatten, turning deep Endless into a pure build-craft and piloting benchmark.
- **Open Questions**:
  - At what exact Act or Endless Tier does `iLvl`-driven build churn stop feeling fresh and start feeling exhausting?
  - Should **Weapon Chassis** (hardest to replace due to slot count + locked-module combinations) receive an infusion/upgrade path even if loose Ordnance Modules and Power Cubes remain strictly drop-replaced?
  - Should endgame introduce **opt-in punitive or stacked Sky Events** (e.g., decaying *Hold the Line* + *Flak Barrage*) as the primary source of pinnacle `iLvl` drops or infusion materials?
