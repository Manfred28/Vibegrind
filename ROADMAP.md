# Winghound — Multi-Session Development Roadmap

> **Created**: `2026-12-03`  
> **Baseline Balance Version**: `1.7.2`  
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

## Session 2 — Gilded Cat Bazaar (Fat Cat Shop), Salvage Economy & Radio Chatter *(Next)*

### Goals
1. **Salvage Economy**
   - Allow players to salvage unwanted Weapons, Modules, and Power Cubes in the Hangar and directly inside the Shop UI into a dedicated shop currency (e.g., *Brass Scrip* / *Smuggler's Coins*), scaled cleanly by Rarity and `iLvl`.
2. **Gilded Cat Encounter & Post-Wave Shop Flow**
   - **Act Unlock & Guarantee**: Unlocks in **Act 2+**. Replaces standard Sky Event wave modifiers when triggered (preserving the strict max-1-event-per-stage rule). Add an Act-level escalation / near-guarantee so players reliably encounter at least one Gilded Cat per Act, weighted toward the later stages (`X-2` / `X-3`) before the Act Boss.
   - **Killability Tuning**: Trim Gilded Persian HP slightly so Act-matched builds can reliably crack it open under fire.
   - **In-World Post-Wave Interaction**: Defeating the Gilded Cat "cracks it open" and leaves the downed Gilded Cat visible on the canvas rather than interrupting active combat. Once the wave clears, highlight the cracked cat as interactive. Pause next-wave auto-advance while it is present, offering both direct interaction (open Fat Cat Bazaar) and a crisp **"Skip / Next Wave"** control so players aren't awkwardly forced into a modal if they don't want to shop.
3. **Fat Cat Bazaar Inventory & iLvl Rules**
   - Stock a curated spread across multiple rarities (`Standard`, `Brass-Forged`, `Ace-Grade`) with tiered prices and clear previews (slot count, locked slots, synergies, stats).
   - **Weapon iLvl Cap Remains Sacred**: Shop Weapons strictly obey `itemLevel <= areaLevel` so players cannot skip weapon slot brackets early.
   - **Non-Weapon Freedom (Act-Capped)**: Shop **Projectiles, Modifiers, Triggers, Multicasts, and Power Cubes** may ignore `areaLevel` and roll above the current stage up to the **current Act's ceiling** (e.g., Act 2 up to `iLvl 20`, Act 3 up to `iLvl 30`, Act 4 up to `iLvl 40`). Over-leveled projectiles give an exciting surge of power, while over-leveled support mods/cubes provide gentle agency without breaking Act balance.
4. **Lightweight Story & Conversation System ("1930s Radio Chatter")**
   - Build a reusable, compact dialogue overlay (character portrait + 2–3 punchy lines, Space/click advance & skip, auto-suppressed on stage replays so farming stays brisk).
   - Ship with a **Fat Cat Shopkeep** bespoke portrait + shop banter, plus initial Act intro / Barnaby beats—creating the shared foundation for boss taunts and bounty briefings.

---

## Sessions 3–4 — Direct Boss Sandbox Runner & Act 1–4 Boss Rework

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
     - **Act 4 · Lord Purr-dition**: Displacement/hook pressure, cursed sigil zones, and heavy telegraphed Crimson Smash slams.
   - Upgrade boss visual telegraphs, phase-transition tells, and add short pre-fight / phase-shift Radio Chatter taunts.

---

## Session 5 — Mob & Boss Animation + Asset Polish Pass

### Goals
1. **Layered & Procedural Combat Animation (High Impact / Low Friction)**
   - Bring existing painted sprites to life on the 60fps canvas: idle wingbeats/hover/skitter motion, firing squash-and-stretch recoil, charge-glow telegraph windups, Barnaby banking tilt + fluttering scarf/prop, boss phase-damage visual states, and biome-themed death bursts.
2. **Targeted Asset Upgrades (`DESIGN_BIBLE.md` §4.4 Lowest Grades)**
   - Paint bespoke **in-world loot crates / supply parachutes** (currently grade `C`).
   - Replace generic `lucide-react` category glyphs in `ItemTypeIcon.tsx` with custom 1930s aviation micro-emblems (currently `C+`).
   - Revisit any enemy or boss cutouts that need silhouette/contrast touch-ups alongside the animation pass.
3. **Quick Pre-Endgame Balance Cleanup**
   - Address flagged balance alerts from `BALANCE_REPORT.md`: give `Homing Seeker`, `6-Way Nova`, and `On Bounce` clear build niches, and tame runaway 8-slot `GLV → On-Kill` swarm cascades before locking the campaign baseline.

---

## Session 6+ — Pre-Endgame Snapshot, Scaling Rebalance & Endgame Pillar 1 (Bounties)

### Prerequisite: Freeze Campaign Baseline Snapshot
- Before modifying late-game scaling, create a clean **git tag + archived `BALANCE_REPORT.md` + isolated scaling curve constants** representing the pure Act 1–4 campaign setup. This guarantees new campaign Acts can still be inserted ahead of endgame later without untangling endgame math.

### Endgame Scaling Direction
- Rebalance `iLvl`-to-monster-level scaling so `iLvl` growth **softens/flattens around Act 4 (`iLvl 40`)**, shifting ongoing endgame power growth into a **dedicated endgame resource with linear scaling** instead of infinite exponential `iLvl` churn.

### Endgame Pillar 1: Bounties *(Heavy Testing & Iteration)*
- **Spawning & Excitement**: Bounties cannot be spammed back-to-back. A rare drop (**Bounty Warrant**) activates a glowing, high-stakes Bounty contract on a random map stage—seeing one appear on the Descent Map should feel like an event.
- **High-Stakes Ruleset**:
  - **No Mid-Run Hot-Swapping**: Loadout locks on launch so Hangar preparation matters.
  - **Escrow Loot**: Collected drops and Bounty payouts are only kept if Barnaby clears the contract.
- **T2 Enemy Variants**: Introduce upgraded Tier-2 versions of biome mobs with an extra attack/behavioral twist alongside elevated scaling (building on hazard primitives from the Boss Rework).
- **Linear Endgame Reward Loop**: Completing Bounties awards a dedicated Bounty currency feeding a linear progression system (e.g., deterministic airframe/chassis Masterworking, slot reforging, or unlocking the `4×4` Defense Power Cube matrix).

### Multi-Pillar Endgame Vision *(Design Space — Not Yet Scheduled for Implementation)*
Keep Bounties modular so future endgame pillars interlock cleanly rather than living as isolated grinds:
1. **Bounties (Map Contracts)** — High-stakes random-map contracts with T2 mobs, locked loadouts, and escrow loot → primary source of Bounty currency & pinnacle keys.
2. **1-Slot Keystone Relics & Mechanical Legendaries** *(un-tabling `BACKLOG.md` §3)* — Endgame chase drops where every Legendary carries a bespoke mechanical twist and airframes equip **1 build-defining Relic** rather than flat stat sticks.
3. **Hangar Masterwork / Reforge Sink** — Spend Bounty currency on deterministic linear upgrades that preserve attachment to beloved late-game chassis and combos.
4. **Pinnacle Boss Rematches / Boss Rush** — Spend tokens earned across Acts & Bounties to challenge empowered multi-phase Bosses using the Session 3 Boss Runner architecture.

---

## Deferred / Opportunistic Backlog
- **Alternating 2-Projectile Combo Bonus** (`BACKLOG.md` §4): Explore rewarding side-by-side dual-projectile chains without Triggers once core shop, bosses, and endgame stabilize.
- **Audio Foley & Biome Music**: Upgrade procedural WebAudio (`C+`) with richer layered cues or biome loops in a dedicated audio polish pass.
