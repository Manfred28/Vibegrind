# Winghound — Multi-Session Development Roadmap

> **Created**: `2026-12-03`  
> **Baseline Balance Version**: `1.8.0`  
> **Companion Docs**: `DESIGN_BIBLE.md` · `BACKLOG.md` · `BALANCE_REPORT.md`

This roadmap sequences the next several development sessions so each milestone lays clean groundwork (telemetry, dialogue, boss tooling, economy sinks, and balance snapshots) for the systems that follow.

---

## Session 1 — Versioned Live Telemetry & Campaign Signposting *(Shipped — 2026-12-03)*

### Shipped Highlights
1. **Canonical Game & Balance Versioning**
   - `package.json` (`1.7.2`) + `src/game/version.ts` (`GAME_VERSION`, `BALANCE_VERSION`, `BUILD_ID` via `GITHUB_SHA` / `git rev-parse` / UTC stamp, and `BUILD_CHANNEL`) stamped into every stage record, Markdown/JSON export, Title Screen, and Dev Drawer.
2. **Free, Versioned Live Telemetry (Firebase Firestore Spark)**
   - Anonymous, zero-PII, schema-validated write-only stage telemetry (`src/game/firebase.ts` / `src/game/telemetry.ts`) deployed with hardened `firestore.rules` (`allow create` schema-validated + `request.time` timestamp, admin-only `get/list/delete`).
   - Clear opt-out toggle in both Title Screen settings and the Campaign Map Dev Drawer, silent offline fallback, plus admin-only in-app live pull & `.md` / `.ndjson` export segmented by `balanceVersion`. Optional `VITE_TELEMETRY_ENDPOINT` webhook mirror supported too.
3. **Campaign Grinding & Targeted Farming Signposting** *(from `BACKLOG.md` §2)*
   - `src/game/farmingAdvisor.ts` analyzes Weapon, Ordnance Chain, and Defense Cube gaps against the current Act curve and surfaces plain-language farming recommendations with 1-click farm/select controls on `EndModal` (post-defeat) and `CampaignMap`.

---

## Session 2 — Gilded Baron Bazaar (Fat Cat Shop) & Brass Scrip Salvage Economy *(Shipped — 2026-12-03 · v1.8.0)*

### Shipped Highlights
1. **Exponential Brass Scrip Salvage Economy (`2.0×` per 10 iLvls)**
   - Players salvage spare Weapons, Modules, and Power Cubes in the Hangar, Defense Bay, or directly inside the Bazaar's Quick Salvage drawer into **Brass Scrip**, supplemented by an immediate Scrip Purse burst upon cracking the Gilded Baron.
   - Act 1 salvage retains ~50%–65% value in Act 2 while eroding naturally by Act 4 so hoarders cannot sweep the Act 4 shelf.
2. **Gilded Baron Encounter & Calm Post-Wave Dock**
   - Unlocks in **Act 2+** with Act-level pity/escalation (weighted toward stages `X-2` / `X-3`) while keeping Act 1 clean and preserving max 1 Sky Event per stage.
   - Trimmed Gilded Baron HP (`520` base) and escorts (`1–2` Elites). Defeating him drops a cracked gold-spilling cargo barge onto the sky canvas and pauses wave auto-advance once the wave clears, letting players open the Bazaar (`E` or click barge), inspect Hangar (`Tab`), or advance cleanly (`Next Wave` / `Enter`).
3. **Curated 6-Slot Bazaar Shelf & Special Deals**
   - 50% Weapon Chassis slot (strictly obeying `iLvl <= areaLevel`) + Projectiles, Support Modules, and Power Cubes rolling up to the current Act's ceiling (`actMax`), with 1 guaranteed Ace-Grade Chase per shelf, a stage-escalating chance for 1 highlighted **Special Deal · Next-Act Import** non-weapon (`[actMax+1, actMax+4]`), and 1 paid shelf restock per visit.
   - Paired with a modest trim to overall weapon drop weights (`~1–3` weapons/Act) and bespoke painted art (`baron_bazaar_backdrop` with twinkling gold coin glints + `baron_cracked_barge`).
4. **1930s Cockpit Radio Chatter, Broken-Compass Story Arc & Portraits *(Shipped — 2026-12-03)***: Added non-obstructive click-through bottom-right cockpit radio overlay (auto-advancing with pause-aware reading timer and `X` dismiss), humorous broken-compass Act 1–4 intros & repeat-farm quips, Act Boss intro/phase/defeat banter (minibosses excluded), Gilded Baron in-flight & live reactive Bazaar merchant speech, max-1-per-stage exceptional drop quips, and 5 bespoke painted 1930s gouache Boss & Merchant portraits.

---

## Sessions 3–4 — Direct Boss Sandbox Runner & Act 1–4 Boss + Miniboss Rework

### Goals
1. **Direct Boss Runner & Rapid Iteration Harness *(Build First)***
   - Add a Dev Drawer launcher to drop straight into any Act Boss (`Baron von Whiskers`, `Arachne von Silk`, `Ignis von Vulcan`, `Lord Purr-dition`) at Phase 1, 2, or 3 using either the player's current save loadout or an Act-matched benchmark preset.
   - Add a matching `npm run playtest -- --boss=<id>` mode for headless validation.
   - Design this harness cleanly so it can later power a **Boss Rush / Pinnacle Rematch** endgame mode.
2. **Act 1–4 Boss Mechanical Overhaul**
   - Rework all four Act Bosses from generic bullet-volume patterns into distinct, readable spatial encounters with clear telegraphs, arena control, and punish windows (following `skills/winghound-enemy-design/SKILL.md`):
     - **Act 1 · Baron von Whiskers**: Ace formations, sweeping strafing runs, and vintage airship ordnance.
     - **Act 2 · Arachne von Silk**: Ambush pounces, silk/web zoning corridors, and skittering hazards.
     - **Act 3 · Ignis von Vulcan**: Sweeping magma fire-walls, serpentine flame streams, and radial heat pulses.
     - **Act 4 · Lord Purr-dition**: Displacement/hook pressure, cursed sigil zones, heavy telegraphed Crimson Smash slams, and **reworking Crimson Lightning into a channeled firebeam** — faster sweep speed, clearly telegraphed, and **not aimed directly at the player on ignition** so Barnaby has a fair escape lane before the beam sweeps across.
   - Upgrade boss visual telegraphs, phase-transition tells, and add short pre-fight / phase-shift Radio Chatter taunts.
3. **Miniboss Anti-Circling & Spatial Pressure Pass**
   - Build beyond the initial predictive-lead & active-tracking improvements so Act 1–4 minibosses cannot be trivially solved by tight orbiting: add close-range radial pushback tells, sweeping crossfire/pincer shots, and dynamic reposition dashes.

---

## Session 5 — Mob & Boss Animation + Asset Polish Pass *(Shipped — 2026-12-03)*

### Shipped Highlights
1. **Layered & Procedural Combat Animation**: Live 60fps animations across all 17 enemy/boss archetypes and Barnaby (spinning propellers, skittering spider legs, wingbeat cycles, flickering flame wisps, orbiting occult orbs, telegraph charge cues, firing recoil & muzzle flashes, boss phase-damage states, Barnaby banking tilt + fluttering scarf, and biome-themed death bursts).
2. **Targeted Asset Upgrades**: Painted 1930s gouache in-world loot crates, custom aviation SVG micro-emblems in `ItemTypeIcon.tsx`, and analog VU meter on `RadioChatterOverlay`.
3. **Pre-Endgame Balance & UX Polish**: Toned-down translucent boss/enemy hit-flashes, electric-cyan activated Power Cube highlights, stronger Brass/Ace modifier rolls, Clockwork Sky-Mine buff, rarer Pierce affix, improved Act 3 split-projectile telegraphing, Hold the Line rebalance, interactive click-to-advance tutorials + Bullet Visibility tip, and live telemetry Act 4 tuning.

---

## Session 6 — Pre-Endgame Snapshot, Scaling Rebalance & The Endless Dark *(50–100 Stage Endgame Climb)*

### Why The Endless Dark Comes Before Bounties
- The current non-repeating Act 1–4 campaign plays in roughly **30–60 minutes**, which is too short before content begins repeating. Building **The Endless Dark** first gives Winghound a substantial, grindier **50–100 stage** endgame spine where players push deeper, refine builds, and chase long-term milestones—making **Bounties** (Session 7+) much more rewarding as an exciting secondary scaling and distraction layer alongside the climb.

### Prerequisite: Freeze Campaign Baseline Snapshot
- Before modifying late-game scaling, create a clean **git tag + archived `BALANCE_REPORT.md` + isolated scaling curve constants** representing the pure Act 1–4 campaign setup. This guarantees new campaign Acts can still be inserted ahead of endgame later without untangling endgame math.

### Endgame Scaling Direction
- Rebalance `iLvl`-to-monster-level scaling so `iLvl` growth **softens/flattens around Act 4 (`iLvl 40`)**, shifting ongoing endgame power growth into **The Endless Dark's deeper progression tracks and dedicated linear endgame resources** instead of infinite exponential `iLvl` churn.

### Endgame Pillar 1: The Endless Dark *(50–100 Stages)*
- **50–100 Stage Grindier Ladder**: A structured, milestone-driven descent beyond Act 4 (e.g., 50–100 escalating stages grouped into deeper strata/depths with checkpoint bosses, distinct hazard rules, and deliberate farming/grind pacing).
- **Tier-2 Enemy Variants & Sky Event Escalation**: Gradually introduce upgraded T2 biome enemies (including faster cathedral chain hooks for `hell_gargoyle` from `BACKLOG.md` §6) and full Sky Event variety as depth increases.
- **Long-Term Scaling Hooks**: Unlock deeper airframe progression across depth milestones (e.g., `4×4` Defense Power Cube matrix expansion, Masterwork tiers, and endgame crafting/slot unlocks such as rare locked-slot removal).

---

## Session 7+ — Endgame Pillar 2: Bounties *(Additional Scaling & Distraction Layer)*

### Bounties *(Heavy Testing & Iteration)*
- **Role Alongside The Endless Dark**: Serves as an exciting, high-stakes break and supplementary scaling engine while climbing the 50–100 stages of *The Endless Dark*.
- **Spawning & Excitement**: Bounties cannot be spammed back-to-back. A rare drop (**Bounty Warrant**) activates a glowing, high-stakes Bounty contract on a random map stage—seeing one appear on the Descent Map should feel like an event.
- **High-Stakes Ruleset**:
  - **No Mid-Run Hot-Swapping**: Loadout locks on launch so Hangar preparation matters.
  - **Escrow Loot**: Collected drops and Bounty payouts are only kept if Barnaby clears the contract.
- **T2 Enemy Variants & Mutators**: Combines Tier-2 mob twists with contract modifiers for sharp tactical variety.
- **Linear Endgame Reward Loop**: Completing Bounties awards a dedicated Bounty currency feeding deterministic linear upgrades (chassis Masterworking, slot reforging, or rare Rivet-Breaker locked-slot removal).

### Multi-Pillar Endgame Vision *(Design Space — Not Yet Scheduled for Implementation)*
Keep endgame pillars modular so they interlock cleanly rather than living as isolated grinds:
1. **The Endless Dark (50–100 Stage Core Climb)** — The primary long-form grindier endgame progression spine with depth strata, T2 enemies, and milestone bosses.
2. **Bounties (High-Stakes Map Contracts)** — Rare-warrant distractions with locked loadouts and escrow loot → supplementary scaling currency, crafting materials, & pinnacle keys.
3. **1-Slot Keystone Relics & Mechanical Legendaries** *(un-tabling `BACKLOG.md` §3)* — Endgame chase drops where every Legendary carries a bespoke mechanical twist and airframes equip **1 build-defining Relic** rather than flat stat sticks.
4. **Hangar Masterwork / Reforge Sink** — Spend endgame/Bounty currency on deterministic linear upgrades that preserve attachment to beloved late-game chassis and combos.
5. **Pinnacle Boss Rematches / Boss Rush** — Spend tokens earned across The Endless Dark & Bounties to challenge empowered multi-phase Bosses using the Session 3 Boss Runner architecture.

---

## Deferred / Opportunistic Backlog
- **Alternating 2-Projectile Combo Bonus** (`BACKLOG.md` §4): Explore rewarding side-by-side dual-projectile chains without Triggers once core shop, bosses, and endgame stabilize.
- **Locked Innate Slot Removal (Rivet-Breaker)** (`BACKLOG.md` §5): Rare consumable drop to unlock an innate locked module on a weapon chassis.
- **Audio Foley & Biome Music**: Upgrade procedural WebAudio (`C+`) with richer layered cues or biome loops in a dedicated audio polish pass.
