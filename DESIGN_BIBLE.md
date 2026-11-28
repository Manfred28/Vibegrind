# WINGHOUND — Official Design Bible

> **Status**: Canonical Living Document  
> **Scope**: Mandatory reference for all visual assets, character/enemy models, UI styling, copywriting, and gameplay direction in *Winghound*. Every new sprite, boss, weapon, or feature **must** adhere to these pillars.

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
| **Ordnance & Danger** | 10% | Maximum-contrast focal hues: enemy shots use glowing crimson/amber-yarn/magenta-claw cores with pure ivory centers; player shots use sunlit gold/amber brass, arc-sky bolts, and emerald Overcharge; Barnaby's Focus hitbox is a crisp cyan/white `4.2px` core. |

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
- **Two Role Categories + S–D Grading**: All combinations are evaluated across **Single-Target (Boss)** (1 target, `0%` On-Kill uptime, realistic spread hit-rate) and **Swarm (Wave Clear)** (5-cat formation, pierce, splash, and kill-rate-scaled On-Kill procs) and graded `S+ / S / A / B / C / D` per slot bracket (`3-slot`, `4–5-slot`, `6–8-slot`).
- **Mandatory Dev Check (`npm run balance`)**: Whenever new modules, triggers, multipliers, weapon chassis, Power Cubes, or Relics are added or tuned, run `npm run balance` to execute regression invariants, refresh `BALANCE_REPORT.md`, and inspect meta health and outliers before shipping.

---

## 8. Airframe Defense Architecture (Path of Exile-Inspired)

- **Three Defense Pillars + Scalable Hull (Hover-Only Cap Display)**:
  - **Hull HP**: `100` base Hull HP, scaling via Hull cubes, active cube synergies, and relics; enemy attacks carry scaled wave damage & accuracy (`Tabby 14`, `Calico 24`, `Siamese Sniper 38` high-velocity needle, `Baron 22/46`).
  - **Armor**: PoE hit-size formula `clamp(armor / (armor + 8 × dmg), 0, cap)` (`85%` base cap, `90%` max with *Ironclad Bulwark*, revealed cleanly on hover in Defense Bay).
  - **Evasion**: PoE deterministic entropy counter `clamp(evasion / (evasion + accuracy), 0, cap)` (`80%` base cap, `85%` max with *Ghostwing Gyroscope*, revealed cleanly on hover in Defense Bay).
  - **Energy Shield**: Regenerating HP buffer absorbing post-Armor hits first and recharging after a delay out of fire (`3.5s` base).
- **Zero-Start Progression + Opt-In Preflight Test Kit**: Normal sorties always start from `0` Power Cubes and `0` Legendary Relics (earned via physical sky drops starting Wave 1). Preflight offers a non-default `Test Kit` toggle for rapid experimentation.
- **Extensible Power Cube Matrix (`rows × cols`, starting `3×3`) — Cube-Owned Synergies**:
  - No global grid line rules: spatial synergy traits belong directly to individual Power Cubes (rarity-scaled roll chance `25%–85%` across 12 grid-size-agnostic spatial traits covering adjacency, corners, interior cells, edges, and row/column type variety), illuminating in gold when active.
  - Cubes that roll **without** a synergy trait become **High-Output Plain Cubes** (`+24%–28%` stronger raw base stats), keeping placement-free or mono-stat stacking genuinely viable alongside spatial synergy puzzles.
- **3 Legendary Defensive Relic Slots (Boss-Only Rare Drops)**: Curated catalog of 9 unique relics (5 route keystones + 4 standalone safeguards; max 1 copy equipped per unique relic; `0%` from standard/elite enemies and `8%` chance on Boss kills for long-term chase pacing; *Ace's Silk Scarf* auto-evade on `25s` cooldown; *Clockwork Siphon* 25%-chance modest kill restore).
- **Internal EHP & Defense Tiers**: Swarm EHP, Heavy/Boss EHP, Max Safe Hit, and `S+ / S / A / B / C / D` Defense Tiers are tracked **internally** in `defenseCompiler.ts` and `BALANCE_REPORT.md` (not displayed in player-facing Hangar UI).
