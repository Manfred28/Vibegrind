# Winghound Development Backlog

> **Active Multi-Session Plan**: See `ROADMAP.md` for the current prioritized milestone sequence (Telemetry → Fat Cat Shop/Salvage → Animations/Assets → Boss Runner & Rework → Pre-Endgame Snapshot & The Endless Dark → Bounties).

Tracked design, content, visual, and mechanical improvements deferred for future passes. Items here were explicitly scoped out of the current combat/economy pass so core balance, telemetry, and progression settle first.

---

## 1. Visuals & Art Polish

### Enemy Animations & Asset Quality Pass *(Shipped — 2026-12-03)*
- **Status**: Shipped 60fps layered & procedural animations across all 17 enemy/boss archetypes and Barnaby (`src/game/unitAnimations.ts`, `enemyRegistry.ts`, `renderer.ts`) — including spinning propellers, articulated skittering spider legs, wingbeat cycles, flickering flame wisps, orbiting occult orbs, telegraph crouch/charge cues, firing recoil & muzzle flashes, boss Phase 2–3 fracture overlays & shockwaves, Barnaby's billowing silk scarf & wingtip slipstreams, and biome-themed multi-layer death bursts (`feather`, `smoke`, `web`, `shard`, `spark`, `coin`). Also upgraded in-world loot crates to 4 painted 1930s gouache chroma-key sprites, replaced `ItemTypeIcon` Lucide glyphs with bespoke aviation SVG emblems, and added an analog VU meter to `RadioChatterOverlay`.
- **Remaining Stretch Polish**: Multi-frame hand-painted spritesheets or flipbook explosion sheets remain optional future upgrades tracked in `DESIGN_BIBLE.md` §4.4.

### Custom Module, Weapon, Sky Event & Defense Cube Assets *(Shipped — 2026-12-02)*
- **Status**: Shipped bespoke 1930s gouache & ink painted assets for all 4 Defense Power Cubes (`PowerCubeIcon`), plus bespoke SVG iconography for all 10 Modifiers, 3 Multicasts, 6 Triggers (`ModuleIcon`), 9 Weapon Chassis (`WeaponIcon`), 5 Sky Events (`SkyEventIcon`), and 11 Relics (`RelicIcon`) across the Hangar, Defense Bay, HUD chain strip, Campaign Launch Bar, and EndModal.
- **Ongoing Tracking**: Future art upgrades (e.g., painted weapon plates, painted relic raster art when un-tabled, and acoustic foley/music) are tracked candidly in `DESIGN_BIBLE.md` §4.4 (*Living Asset Quality Register*).

---

## 2. Campaign Progression & Loot Signposting

### Campaign Grinding & Targeted Farming Signposting *(Shipped — 2026-12-03)*
- **Status**: Shipped `src/game/farmingAdvisor.ts` with plain-language targeted farming signposting on both the post-defeat `EndModal` (with 1-click farm launch) and `CampaignMap` (when returning after a defeat or inspecting an uncleared Boss behind the Act curve).

---

## 3. Tabled Endgame Systems (Rework Required)

### Defensive Relics Rework
- **Current Status**: Tabled (`BOSS_RELIC_DROP_CHANCE = 0`, UI hidden in Defense Bay; save schema preserved).
- **Why Tabled**: Without Act scaling, flat defensive relics behave like endgame chase gear rather than Act 1–4 progression pieces, and 3 simultaneous slots make defensive power spiky and hard to balance.
- **Planned Rework**:
  - Limit airframes to **1 active Relic slot** (a build-defining keystone choice).
  - Scale relic effects cleanly with Act / Area Level or tie them to an endgame Act 5+ / Boss Rush progression tier.

### Legendary (`mythic`) Tier Rework
- **Current Status**: Tabled (zero drop weight in `progression.ts`; Ace-Grade is the current natural rarity ceiling; save schema preserved).
- **Why Tabled**: Currently `mythic` only multiplies numerical rolls, which dilutes what a Legendary drop should feel like.
- **Planned Rework**:
  - Every Legendary **modifier** should grant a bespoke, tailored mechanical twist specific to that module (not just higher numbers).
  - Every Legendary **weapon chassis** should carry a unique signature airframe/firing mechanic (e.g., heat-venting overdrive, split-barrels on overcharge, built-in trigger echo).

---

## 4. Ordnance Chain Mechanics to Explore

### Alternating 2-Projectile Combo Bonus (Slotting Attacks Side-by-Side)
- **Context**: Currently, slotting two Attack Projectile modules consecutively without a Trigger alternates firing them in separate cast blocks (`Cast Block #1 → Cast Block #2`), which is rarely superior to stacking modifiers onto a single primary projectile.
- **Concept to Consider**: Reward deliberate dual-projectile chains when two *different* projectiles sit adjacent without a Trigger — e.g., an **Alternating Volley / Crossfire Combo** bonus (faster cycle handoff, combo crit/damage boost on alternating hits, or priming synergy where Projectile A marks targets for Projectile B).
- **Alternative Considered**: Giving projectile cards a secondary "Reserve / Companion" stat when slotted alongside another primary attack.

---

## 5. Inventory & Hangar QoL

### Item Locking (Salvage Protection)
- **Goal**: Let players toggle a lock on favorite unequipped Weapons, Ordnance Modules, and Power Cubes in the Hangar, Defense Bay, and Bazaar Quick Salvage drawer so prized swap pieces cannot be accidentally salvaged into Brass Scrip.
- **Details**:
  - Persist a lightweight `locked?: boolean` flag on item records in `CampaignSaveState`.
  - Render a compact brass padlock toggle on unequipped cargo/chassis cards and suppress/disable the Salvage action while locked (including hiding or graying out locked items in Bazaar Quick Salvage).

### Locked Innate Slot Removal (Rare Drop / Rivet-Breaker)
- **Goal**: Give players an exciting rare way to remove or unlock a chassis's innate locked module (`lockedSlots`) so a high-slot weapon drop with an awkward locked module can be rescued into a dream build-around chassis.
- **Details**:
  - Potential form factor: rare consumable drop (**Rivet-Breaker Torch** / **Master Wrench**) from Bosses, the Gilded Baron Bazaar, or Endless Dark / Bounty rewards that strips one locked slot on a chosen weapon into a normal open slot.

---

## 6. Enemy Variants & Tier-2 Upgrades

### Tier-2 Mob Upgrade — Faster Cathedral Chain Hook (`hell_gargoyle`) *(Shipped — The Endless Dark)*
- **Status**: Shipped in *The Endless Dark* (Depth 15+ fixed Tier-2 guest packs): T2 Iron-Maw Gargoyles fire faster hooks with a tighter telegraph window and snappier reel-in while keeping base Act 4 hooks approachable.

---

## 7. Endless Dark Visual Evolution & Post-Endgame

### Progressive Boss Mutation Art (`boss_nyx_void` Forms I–V)
- **Goal**: Give Arch-Baroness Nyx distinct visual mutations / airframe refit silhouettes across Forms I–V (Stages D-10, D-20, D-30, D-40, D-50) matching her newly unlocked astrolabe rings, singularity wells, eclipse beams, and rift-step drives.

### Progressive Endless Dark Background Assets
- **Goal**: Paint additional stratum-specific Endless Dark backdrops so the abyss visibly shifts as pilots descend from the Outer Rim (D-1..10) down to the Event Horizon (D-41..50).

### The Eternal Light (Post-Endless Dark Endgame Area)
- **Concept**: Beyond the deepest strata of The Endless Dark, the void hits an inversion point and begins brightening — transitioning into **The Eternal Light**, a radiant celestial post-endgame realm with new skies, enemies, and ladder depth.

---

## 8. Bounties, Epic Item Tier & Rare Craft Orbs (Next Milestone Workshop)

### Epic Item Tier (Working Name: *Sky Warden* — Name TBD)
- **Concept**: Defer a generic item upgrade bench in favor of introducing a new **Epic** item tier above Ace-Grade (working title *Sky Warden*, to workshop) featuring stronger base scaling and additional affixes.

### Bounties Loop & Map Modifiers
- **Core Loop**: Bounties send players back to earlier Campaign & Endless Dark maps for targeted endgame hunts, paired with a **"Jump to Next Bounty"** quick-navigation button on the Descent Map.
- **Map Effects**: Reuse existing Sky Event / wave effects or introduce new Bounty-exclusive modifiers that stay **permanent for the entire run** (to workshop).
- **Dynamic Scaling**: Scale earlier Bounty maps up/down relative to the player's current build tier (e.g., down to a B-tier challenge baseline) while maintaining item drops at the `iLvl` of the player's highest unlocked campaign map — and if scaled below baseline, drop the max `iLvl` proportionally.

### Rare Craft Item Drops (Workshop — Tentative Rarity Order, Descending)
1. **Add Socket** — Punch an extra module socket into a weapon chassis.
2. **Remove Locked Mod** — Strip a chassis's innate locked slot (`lockedSlots`) into an open slot.
3. **Upgrade Mod** — Bump a module's `iLvl` / stat tier (details to workshop).
4. **Reroll Mod** — Reroll a module's affix / stat values (details to workshop).
5. **Lock + Upgrade Mod** — Upgrade a module in any slot at the cost of locking it in place (exact rarity order & slot rules to workshop).

### Rare Gilded Baron Ambush Bounty
- **Trigger**: After repeatedly cracking/destroying the Gilded Baron's cargo barge across runs, he lures Barnaby into a special payback Bounty.
- **Mechanics**: Throughout the entire Bounty run, the **Gilded Baron** stays continuously visible hovering at the top of the arena, flinging coin-themed projectiles at Barnaby on top of the active map effect, culminating in a brand-new **money-themed Boss** encounter at the finale.

### Double Boss Bounty
- **Concept**: High-stakes Bounty variant pitting Barnaby against **two Bosses simultaneously** in the finale wave for boosted spoils.
