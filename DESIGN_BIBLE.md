# WINGHOUND — Official Design Bible

> **Status**: Canonical Living Document  
> **Scope**: Mandatory reference for all visual assets, character/enemy models, UI styling, copywriting, and gameplay direction in *Winghound*. Every new sprite, boss, weapon, or feature **must** adhere to these pillars.

### Quick Table of Contents
1. [The Cardinal Rule: "Critters First, Craft Second"](#1-the-cardinal-rule-critters-first-craft-second)
2. [Art Direction & Visual Style](#2-art-direction--visual-style)
3. [Color Grammar & Bullet-Hell Readability (60–30–10)](#3-color-grammar--bullet-hell-readability-603010)
4. [Canonical Roster ("Cats First, Planes Second")](#4-canonical-roster-cats-first-planes-second)
5. [Asset Generation & Technical Sprite Pipeline](#5-asset-generation--technical-sprite-pipeline)
6. [Core Gameplay & Progression Pillars](#6-core-gameplay--progression-pillars)
7. [Ordnance Scaling & Automated Balance Governance](#7-ordnance-scaling--automated-balance-governance)
8. [Airframe Defense Architecture (Path of Exile-Inspired)](#8-airframe-defense-architecture-path-of-exile-inspired)
9. [Enemy Levels, Item Levels & Tightened Loot Economy](#9-enemy-levels-item-levels--tightened-loot-economy)

---

## 1. The Cardinal Rule: "Critters First, Craft Second"

Winghound is **not** a generic airplane shooter with animal names slapped on. It is a **storybook aerial dogfight** where expressive animals are the literal silhouettes flying through the sky.

- **70 / 30 Silhouette Split**: Every flying unit must read unmistakably as a **cat (enemy)** or **dog (player)** first (65–70% of visual mass), and as a vintage aircraft second (30–35%).
- **Big Expressive Faces & Anatomy**: Pointed ears, whiskers, furrowed brows, aviator goggles, monocles, outstretched paws/toe-beans, puffed fur, and streaming tails are the primary focal read—never hide the animal inside a tiny cockpit dot.
- **Strapped-On 1930s Aviation Gear**: Canvas wings, riveted brass collars, leather harnesses, wing-mounted props, yarn-bomb slings, and shoulder rifles are **buckled onto** the animal's body rather than enclosing it in a smooth metal fuselage.
- **Boss Exception (Fused Dreadnought)**: Boss airships fuse a colossal, unmistakable aristocratic cat warlord (ears, glowing eyes, monocle, Pickelhaube helmet, curled brass mustache-whiskers) directly into the prow of a riveted brass dreadnought so the face still dominates the silhouette.

---

## 2. Art Direction & Visual Style

- **Medium**: 1930s hand-painted gouache & bold dark-ink linework (*Porco Rosso* meets classic illustrated pulp aviation posters).
- **Linework**: Crisp, hand-inked dark exterior outlines (`#16121A` / `#1E1820`) around every unit so silhouettes pop cleanly against the twilight sky at 60fps.
- **Materials**: Oil-stained brown leather, riveted antique brass, patched warm canvas, crimson lacquer, cream silk, and textured fur coats (stripes, calico patches, Siamese points, scruffy terrier tufts).
- **Strictly Banned Clichés**:
  - No neon cyberpunk cyan/magenta glow or sci-fi laser aesthetics.
  - No glossy 3D plastic/toy renders or smooth airbrushed gradients without ink structure.
  - No cold realistic military jets, gray steel stealth silhouettes, or generic bullet-hell geometric ships.

---

## 3. Color Grammar & Bullet-Hell Readability (60–30–10)

| Layer | Budget | Palette & Purpose |
| --- | --- | --- |
| **Sky Arena** | 60% | Calm dusk-cobalt to warm plum horizon (`#0D1526` → `#162138` → `#262335`), faint brass compass lines, and drifting twilight/warm-amber clouds. Never competes with bullets. |
| **Critters & Craft** | 30% | Warm natural fur palettes (ginger tabby, white/rust/charcoal calico, cream/espresso Siamese, russet terrier) with antique brass (`#D4A048`) and deep crimson (`#991B1B`). |
| **Ordnance & Danger** | 10% | Maximum-contrast focal hues: enemy shots use glowing crimson/amber-yarn/magenta-claw cores with pure ivory centers (hitboxes aligned tightly to solid visual cores); player shots use sunlit gold/amber brass, arc-sky bolts, and emerald Overcharge; Barnaby's Focus hitbox is a truthful cyan/white `9.5px` fuselage + inner wing-root core. Friendly ground/sky AoEs (Napalm fire zones & Flak airburst rings) render strictly on an under-layer beneath enemies and enemy bullets. |

- **Combat Visual Clarity Controls (HUD, Pause & Title)**:
  - **Subtle Projectile & AoE Outlines**: Toggleable shape-hugging subtle **green** outline on player projectiles, shrapnel, arcs, and friendly AoEs (Napalm zones, Flak blasts) plus subtle **red** outline on enemy projectiles—preserving each projectile's silhouette and hue identity.
  - **Player Shot Opacity Slider (`30%`–`100%`)**: Dims player projectiles, arcs, and friendly fire zones down to `30%` minimum while keeping all incoming enemy bullets at `100%` contrast.

---

## 4. Canonical Roster ("Cats First, Planes Second")

### Player — Barnaby the Winghound
- **Concept**: Plucky, scruffy russet-brown terrier ace strapped into a compact riveted crimson-and-brass twin-wing harness.
- **Key Tells**: Forward-pointing terrier snout, floppy ears, dark leather aviator cap, gleaming amber goggles, billowing cream silk scarf trailing behind, spinning brass nose prop.
- **Orientation**: Drawn top-down facing **UP (12 o'clock)**; starts at the bottom of the arena facing incoming airspace.

### Enemy 1 — Tabby Scout ("Ginger Pouncer")
- **Concept**: Fierce orange striped tabby stretched forward in a flying superman-pounce pose with outstretched claws/toe-beans.
- **Aviation Gear**: Leather aviator goggles, tiny brass propeller clipped to a crimson collar, compact riveted cream-and-slate monoplane wings buckled across its back, striped tail rudder.
- **Behavior**: Enters from top edge into a predictable horizontal sine patrol lane; fires **1 basic aimed crimson shot** on a measured cooldown.

### Enemy 2 — Calico Bomber ("Chonk Carrier")
- **Concept**: Plump, round, grumpy tri-color calico cat (white, burnt-orange, charcoal patches) flying like a furry loaf-blimp.
- **Aviation Gear**: Leather flight cap & goggles, stubby riveted biplane wings strapped to its chunky flanks with twin brass wing props, glowing amber-red yarn bombs tucked into its harness.
- **Behavior**: Descends from top edge and cruises steadily side-to-side; fires a **twin parallel yarn-bomb salvo** with deliberate cooldowns.

### Enemy 3 — Siamese Sniper ("Razor Dart")
- **Concept**: Sleek, slender cream-and-espresso Siamese hunter diving like a dart with swept-back dark ears and icy-blue eyes.
- **Aviation Gear**: Gleaming brass targeting monocle, crimson leather harness, narrow swept dart-wings, shoulder-mounted brass sniper barrel, whipping dark tail.
- **Behavior**: Takes a steady upper-sky perch, locks a crisp crimson sightline telegraph, fires a fast claw-needle shot (twin on Elites), then shifts lanes.

### Boss — Baron von Whiskers ("Dread-Cat Dirigible")
- **Concept**: Colossal imperious aristocratic cat warlord fused atop an armored brass-and-crimson cat-eared zeppelin dreadnought.
- **Aviation Gear**: Spiked brass Pickelhaube helmet, golden monocle, giant curled brass mustache-whiskers, twin triple-barrel flank turrets, crimson tail fins.
- **Behavior**: 3-phase top-sky dreadnought encounter with fair phase-shift clears and guaranteed high-rarity spoils.

### Guidelines for Future Cat Squadrons
Any future enemy added to *Winghound* must follow the same breed-archetype pattern:
- **Breed = Role Silhouette** (e.g., *Sphynx Interceptor* = hairless speedster with twin turbo-ear intakes; *Maine Coon Carrier* = massive fluffy fortress launching kitten drones; *Tuxedo Duelist* = monocled fencing ace).

---

## 5. Asset Generation & Technical Sprite Pipeline

All generated unit sprites **must** follow this exact specification so they integrate cleanly into the HTML5 Canvas 2D engine at 60fps:

1. **Orientation Contract**:
   - **Enemies & Bosses**: Top-down overhead sprite facing straight **DOWN (6 o'clock)** so the cat's face, ears, goggles, and whiskers face Barnaby right-side up. Rendered with `ctx.rotate(enemy.angle - Math.PI / 2)`.
   - **Player (Barnaby)**: Top-down overhead sprite facing straight **UP (12 o'clock)**. Rendered with `ctx.rotate(player.aimAngle + Math.PI / 2)`.
2. **Chroma-Key Isolation Rule**:
   - Generate on a **completely flat, solid, uniform pure chroma-key green (`#00FF00`)** background with zero cast shadows, no sky, no clouds, no gradient, and generous edge margins.
   - **Zero Green Inside Subject**: Explicitly forbid green anywhere on the animal or gear (always use amber/gold or icy-blue eyes, never green eyes or green scarves).
3. **Runtime Alpha Extraction (`src/game/sprites.ts`)**:
   - Loaded via **relative paths** (`./src/assets/images/...`) so both local dev and GitHub Pages subfolder deployments resolve cleanly.
   - Processed once at load time through green-excess chroma-keying + edge green-despill + tight bounding-box crop + pre-baked pure-white hit-flash silhouette canvas.
   - Procedural Canvas fallbacks remain wired so zero frames ever render blank before load completion.

### Canonical Asset Registry

| Unit / Slot | File Path (Relative) | Aspect | Facing |
| --- | --- | --- | --- |
| Title Key Art | `./src/assets/images/winghound_title_keyart_1795805156202.jpg` | 16:9 | Hero |
| Barnaby Portrait | `./src/assets/images/barnaby_pilot_portrait_1795805155837.jpg` | 1:1 | Portrait |
| Barnaby (Player) | `./src/assets/images/dog_barnaby_player_1795831769523.jpg` | 1:1 | Up (12:00) |
| Tabby Scout | `./src/assets/images/cat_tabby_scout_1795831762437.jpg` | 1:1 | Down (6:00) |
| Calico Bomber | `./src/assets/images/cat_calico_bomber_1795831763663.jpg` | 1:1 | Down (6:00) |
| Siamese Sniper | `./src/assets/images/cat_siamese_sniper_1795831764816.jpg` | 1:1 | Down (6:00) |
| Gilded Persian (Treasure Cat) | `./src/assets/images/cat_treasure_persian_1795865111285.jpg` | 1:1 | Down (6:00) |
| Baron von Whiskers | `./src/assets/images/cat_boss_baron_1795831768647.jpg` | 4:3 | Down (6:00) |

---

## 6. Core Gameplay & Progression Pillars

- **Weapon Chassis + Ordered Ordnance Chain**: First-class weapon chassis (`Standard` → `Brass-Forged` → `Ace-Grade` → `Legendary`) define slot count (3–8 slots; 3–4 common, 8 rare below Legendary), base stats, and `0–3` randomly locked innate modules. Starter weapon is a single 3-slot Open Frame (`Sopwith Twin-Rivet Mk.I`); dropped weapons carry only their locked modules (never loose pre-attached modifiers).
- **Physical Loot Pressure**: No automatic wave-clear or map-wide loot vacuum—Barnaby must physically fly through danger to snatch dropped crates before their countdown arcs expire.
- **Readable Escalation**: Player spawns at the bottom facing up; cat squadrons enter from the top in readable lanes with fair early projectile volume (Tabby: 1 shot, Calico: 2 shots) scaling into bullet-hell curtains by Wave 5.
- **Desktop & Mobile Parity**: WASD/Arrows + Mouse/Auto-Aim + Shift Focus on desktop; floating virtual move/aim sticks + predictive velocity-lead auto-aim + bottom-right Focus toggle + tap-to-swap Hangar on touch devices.

---

## 7. Ordnance Scaling & Automated Balance Governance

- **Parent-to-Child Multiplier Inheritance**: Every projectile carries its accumulated `chainDamageMult` (from upstream modifiers, multicasts, and triggers) into every child projectile it triggers (`child.chainDamageMult = parent.chainDamageMult × triggerMult × childModifiers`). Weapon chassis `baseStats.damageMult` applies cleanly **once** per projectile.
- **Strict Left-to-Right Forward Rules**: Modifiers and multicasts strictly apply forward (never backward onto a preceding projectile unless a future module explicitly sets `applyDirection: 'backward'`). Intervening `[Modifier/Multicast] + [Trigger]` between two projectiles resolves `Trigger` internally onto the preceding projectile while forwarding the modifier strictly onto the triggered projectile, with zero mid-chain phantom `Brass Primer` shots and zero end-of-weapon wrap-around. Dropped weapons never lock a modifier, multicast, or trigger without a following open slot or locked projectile.
- **Six Distinct Projectile Identities**:
  - **Rivet Bolt (`RVT`)**: Accelerating marksman slug (`+18%` speed over `0.35s`, `1.8°` spread) with a `22%` Deadeye Crit chance (`1.65×` damage).
  - **Flak Canister (`FLK`)**: Proximity-fused airburst shell (`34px` fuse, `68px` radial blast) that sprays `4` short-range non-triggering brass shrapnel splinters (`30%` dmg each).
  - **Incendiary Flare (`FLR`)**: Fast precision flare that applies non-stacking **Ignite** (`3.0s`, `55%` hit dmg/s; highest burn wins & refreshes) and deals `+20%` Flare-Up direct damage vs. already-burning cats.
  - **Arc Spark (`ARC`)**: Ultra-fast magneto-bolt chaining jagged lightning to up to `2` nearby cats (`145px`, `0.75×` falloff, non-triggering) or discharging `+15%` Static Overload against lone targets.
  - **Sawtooth Disc (`SAW`)**: Armor-piercing ricochet blade (`2` pierce, `3` bounces) that clears its enemy hit-lock on wall bounce and ramps `+20%` damage + `+12%` speed per bounce (max `3` stacks).
  - **Napalm Canister (`NAP`)**: AoE-leaning fuel drum with low direct hit (`13` base) that bursts on impact or fuse expiry into an `84px` lingering fire zone (`3.0s`, `165%` dmg/s, `0.25s` ticks; radius soft-capped at `115px`). Overlapping zones per enemy evaluate the top 3 clouds with **dampened multicast overlap** `min(top1 × 1.45, top1 + top2 × 0.30 + top3 × 0.15)` so multicast blankets lanes in swarms without melting lone bosses.
- **Two Role Categories + S–D Grading**: All combinations are evaluated across **Single-Target (Boss)** (1 target, `0%` On-Kill uptime, realistic spread hit-rate, non-stacking Ignite & `1.45×` Napalm overlap cap) and **Swarm (Wave Clear)** (5-cat formation, pierce, airburst/shrapnel, chain lightning, multi-lane Napalm coverage, and kill-rate-scaled On-Kill procs) and graded `S+ / S / A / B / C / D` per slot bracket (`3-slot`, `4–5-slot`, `6–8-slot`).
- **Mandatory Dev Check (`npm run balance`)**: Whenever new modules, triggers, multipliers, weapon chassis, Power Cubes, or Relics are added or tuned, run `npm run balance` to execute regression invariants, refresh `BALANCE_REPORT.md`, and inspect meta health and outliers before shipping.

---

## 8. Airframe Defense Architecture (Path of Exile-Inspired)

- **Three Defense Pillars + Scalable Hull (Hover-Only Cap Display)**:
  - **Hull HP**: `100` base Hull HP, scaling via Hull cubes, active cube synergies, and relics; enemy attacks scale directly with **Enemy Level** (`1.18^(Lv-1)` damage and accuracy) from base Lv 1 profiles (`Tabby 14`, `Calico 24`, `Siamese Sniper 38`, `Baron 16/32` → `~43/86` at Wave 5 Lv 7).
  - **Armor**: PoE hit-size formula `clamp(armor / (armor + 8 × dmg), 0, cap)` (`85%` base cap, `90%` max with *Ironclad Bulwark*, revealed cleanly on hover in Defense Bay).
  - **Evasion**: PoE deterministic entropy counter `clamp(evasion / (evasion + accuracy), 0, cap)` (`80%` base cap, `85%` max with *Ghostwing Gyroscope*, revealed cleanly on hover in Defense Bay).
  - **Energy Shield**: Regenerating HP buffer absorbing post-Armor hits first and recharging after a delay out of fire (`3.5s` base).
- **Zero-Start Progression + Opt-In Preflight Test Kit**: Normal sorties always start from `0` Power Cubes and `0` Legendary Relics (earned via physical sky drops starting Wave 1). Preflight offers a non-default `Test Kit` toggle (pre-loaded with `iLvl 3` showcase cubes) for rapid experimentation.
- **Extensible Power Cube Matrix (`rows × cols`, starting `3×3`) — Cube-Owned Synergies**:
  - No global grid line rules: spatial synergy traits belong directly to individual Power Cubes (rarity-scaled roll chance `25%–85%` across 12 grid-size-agnostic spatial traits covering adjacency, corners, interior cells, edges, and row/column type variety), illuminating in gold when active.
  - Cubes that roll **without** a synergy trait become **High-Output Plain Cubes** (`+25%` stronger raw base stats), keeping placement-free or mono-stat stacking genuinely viable alongside spatial synergy puzzles.
- **3 Legendary Defensive Relic Slots (Boss-Only Rare Drops)**: Curated catalog of 9 unique relics (5 route keystones + 4 standalone safeguards; max 1 copy equipped per unique relic; `0%` from standard/elite enemies and `8%` chance on Boss kills for long-term chase pacing; *Ace's Silk Scarf* auto-evade on `25s` cooldown; *Clockwork Siphon* 25%-chance modest kill restore).
- **Internal EHP & Defense Tiers**: Swarm EHP, Heavy/Boss EHP, Max Safe Hit, and `S+ / S / A / B / C / D` Defense Tiers are tracked **internally** in `defenseCompiler.ts` and `BALANCE_REPORT.md` (not displayed in player-facing Hangar UI).

---

## 9. Enemy Levels, Item Levels & Tightened Loot Economy

- **Direct Enemy Level ↔ Item Level Coupling**:
  - Regular squadron enemies spawn at **Wave Level** (`Wave N → Lv N`), Elite Aces spawn at **`Wave N + 1`**, and Boss Dreadnoughts spawn at **`Wave N + 2`** (e.g., Wave 5 *Baron von Whiskers* spawns at **`Lv 7`**).
  - Enemy HP (`1.25^(Lv-1)` across campaign Lv 1–7, ramping `+65%/Lv` at Lv 8+ Endless tiers), Attack Damage (`1.18^(Lv-1)`), and Attack Accuracy (`1.18^(Lv-1)`) all derive from Enemy Level (`src/game/progression.ts`).
  - Every dropped **Weapon Chassis** (including its locked innate modules), **Ordnance Module**, and **Power Cube** strictly inherits **`itemLevel = enemy.level`**.
  - **Timeless Relics Exception**: Boss-only **Legendary Defensive Relics** are excluded from Item Level scaling and remain timeless rule-benders across all waves.
- **Rarity vs. Item Level Power Ladder**:
  - Rarity names remain canonical Winghound tiers: **`Standard` (`1.00×`)**, **`Brass-Forged` (`1.14×`)**, **`Ace-Grade` (`1.30×`)**, and **`Legendary` (`1.48×`)** (~14% per step).
  - Item Level compounds at **`+20%` per level** (`1.20^(iLvl-1)`), guaranteeing that **`iLvl (L+1)` of Rarity `R`** is strictly stronger than **`iLvl L` of Rarity `R`** (`+20%`) **and** slightly stronger than **`iLvl L` of Rarity `R+1`** (`+5.2%–5.4%`) across all 27 scalable item archetypes (verified by `npm run balance`).
- **Tightened Physical Loot Economy**:
  - **Regular Squadron**: Low drop cadence (`4.5%` Tabby Scout, `5.5%` Siamese Sniper, `6.0%` Calico Bomber), heavily weighted toward `Standard` (`78%`) and `Brass-Forged` (`20%`), with `2%` `Ace-Grade` and **`0%` `Legendary`**.
  - **Elite Aces (`Wave + 1` iLvl)**: `25%` drop chance (`28%` Standard / `54%` Brass / `16%` Ace / `2%` Legendary).
  - **Boss Dreadnoughts (`Wave + 2` iLvl)**: **1 guaranteed primary drop** (`26%` Brass / `62%` Ace / `12%` Legendary → `74%` Ace+) + **`35%` chance for a 2nd bonus drop** (`15%` Standard / `55%` Brass / `26%` Ace / `4%` Legendary) + independent **`8%` chance** for a timeless Boss-only Legendary Relic.
- **Endless Escalation *(Placeholder Endgame Mode)***:
  - *Note*: **Endless Escalation** (waves past Wave 5) is currently a **placeholder** roadmap target rather than a playable mode. The level formulas and `BALANCE_REPORT.md` validate scaling cleanly through `Wave 10 / Lv 12` so future Endless waves plug in without rebalancing the core curve.

