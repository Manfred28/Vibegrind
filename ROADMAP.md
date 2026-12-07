# Winghound — Multi-Session Development Roadmap

> **Updated**: `2026-12-07`  
> **Current Baseline Version**: `1.11.0`  
> **Companion Docs**: `DESIGN_BIBLE.md` · `BACKLOG.md` · `BALANCE_REPORT.md`

This roadmap tracks shipped milestones through `v1.11.0` and sequences the next wave of development sessions (Sessions 8–12+), folding in playtest feedback, incomplete items from earlier milestones, and newly elevated backlog priorities.

---

## Shipped Foundation (Sessions 1–7 · Through `v1.11.0`)

- **Session 1 — Versioned Live Telemetry & Campaign Signposting *(Shipped — 2026-12-03)***: Canonical versioning (`src/game/version.ts`), zero-PII Firebase Firestore telemetry with opt-out & admin export, and `farmingAdvisor.ts` targeted farming recommendations.
- **Session 2 — Gilded Baron Bazaar, Brass Scrip & 1930s Radio Chatter *(Shipped — 2026-12-03 · v1.8.0)***: Exponential Brass Scrip salvage economy, Act 2+ Gilded Baron encounter & calm post-wave dock, curated 6-slot Bazaar shelf with Special Deals, cockpit radio banter, and 5 painted portraits.
- **Sessions 3–4 — Act 1–4 Boss & Miniboss Mechanical Overhaul *(Partially Shipped)***: Reworked Baron von Whiskers, Arachne von Silk, Ignis von Vulcan, and Lord Purr-dition with distinct telegraphs, beams, slams, and miniboss anti-circling. *(Carried forward into Session 11: Direct Boss Sandbox Runner & headless `--boss=<id>` CLI validator.)*
- **Session 5 — Mob & Boss Animation + Asset Polish + Music *(Shipped — 2026-12-03)***: 60fps procedural combat animation across all unit archetypes, painted loot crates, bespoke aviation SVG iconography, visual clarity controls, and procedural music engine.
- **Session 6 — The Endless Dark (D-1..D-50) & Enemy Armor Shells *(Partially Shipped · v1.9.x)***: 50-stage Endless Dark descent (`Area Lv 41–90`), Void enemy roster, Arch-Baroness Nyx (`boss_nyx_void`), fixed T2 guest packs (including faster `hell_gargoyle` hooks), Eclipse Obsidian & Kintsugi Gold Wave 1 redraws, and chance-based Enemy Armor Shells + Piercing Shred. *(Carried forward into Session 12: live `4×4` Defense Power Cube grid unlock progression.)*
- **Session 7 — Endgame Bounties, Sky Warden Tier, Craft Orbs & `v1.11.0` Balance Pass *(Shipped · v1.10.0–1.11.0)***: Endless Dark Bounty Warrants & 7 run-long mutators, Double Boss Bounties, Escrow Loot, Locked Loadouts, Sky Warden (`warden`) Epic tier, 5 Rare Craft Orbs, sub-`1.0×` Multicast ceiling, and upward Bounty enemy scaling for S/S+ builds.

---

## Session 8 — Combat Polish, Hangar QoL & Bounty UX Pass

*High-impact friction fixes, UI clarity upgrades, and quick mechanical wins before undertaking deeper math and boss overhauls.*

### Goals
1. **Combat & Visual Clarity Fixes**
   - **Gravity Well vs. Gilded Baron**: Grant `treasure_cat` pull immunity in `ordnanceCombat.ts` (`vortexZones`) so Magneto-Snare cannot CC or stall the Gilded Baron cargo barge.
   - **Pillar-Matched Active Defense Cube Outlines**: Replace the uniform cyan active-synergy border/ring in `CubeGlyph.tsx` with pillar-matched high-visibility rings (Amber for Armor, Emerald for Evasion, Sky for Shield, Rose for Hull) so activated synergies remain unmistakable while cube types stay readable at a glance.
2. **Per-Weapon Loadout Memory & Salvage Locking** *(elevated from `BACKLOG.md` §5)*
   - **Per-Weapon Slot Memory**: Persist a `weaponLoadouts` map (`weaponId -> slotIndex -> moduleId`) in `CampaignSaveState` (`useSortieLoadout.ts`). Switching to a weapon with different slot counts or locked-slot positions snapshots the outgoing weapon's exact layout; switching back restores those exact modules from active slots/cargo into their original indices (gracefully skipping salvaged/missing modules). Brand-new weapons without saved layouts continue using smart right-aligned carryover.
   - **Item Salvage Locking**: Add a lightweight `locked?: boolean` flag and brass padlock toggle on unequipped Weapons, Modules, and Power Cubes across Hangar, Defense Bay, and Bazaar Quick Salvage to prevent accidental salvage.
3. **Bounty Indicator Clarity, Mutator Preview & Crosswind Rework**
   - **Badge Ordering & Upfront Mutator**: Make **`BOUNTY`** the **first badge** on every Bounty indicator (Descent Map node pills/cards, Launch Bar, and HUD encounter strip) and display the **active Bounty Mutator** before launch (instead of hiding it behind Dev Hover / in-flight reveal) so players can meaningfully plan around `Locked Loadout`.
   - **Crosswind Buff / `Hold the Line` Pairing**: Upgrade `High-Altitude Crosswind` from a light ignorable drift into a real positioning test — either buffing gust intensity/telegraphs or combining Crosswind with the currently unused `Hold the Line` airspace beacon (`Gale Beacon` / `Crosswind Hold`) so lateral gales actively threaten beacon capture.
   - **Bounty Boss Hygiene**: Cap `boss_nyx_void` inside Bounties to **Form I or Form II**, and fix `getPrimaryBossKindForStage` / Double Boss Bounty generation (`bounties.ts`, `engine.ts`) so Endless Dark non-boss stages do not overwhelmingly spawn Nyx as a Double Boss (mix T2 Act Bosses cleanly instead).

---

## Session 9 — Balance Harness Upgrade, Theorycraft Audit & Itemization Rework

*Strengthen our automated balance/testing tools first, then overhaul late-game itemization & scaling so S-tier builds feel earned without steamrolling 10+ Endless Dark depths unupgraded.*

### Scaling & Itemization North Star
- **Endless Dark Progression Target**: S-tier builds should clearly feel strong (~`1.8×–2.4×` B-tier DPS, comfortably clearing ~4–6 depths ahead), **never** outscaling the next 10+ depths without meaningful upgrades; meanwhile **B-tier builds** should stay viable with steady `+2..+4 iLvl` upgrades.
- **Keep Early Acts Accessible**: Preserve approachable Acts 1–4 onboarding; concentrate deeper itemization tension from **The Endless Dark (`Area Lv 41+`)** onward.

### Goals
1. **Upgrade Theorycraft & 60Hz Headless Testing Suite** *(Closes S++ blind spots)*
   - **Fix `scripts/balance.ts` Beam Search**: Replace the hardcoded `'flak_canister'` partial-prefix probe in `sweepBeamSearch` with multi-archetype probes (`rivet_bolt`, `flak_canister`, `arc_spark`, `sawtooth_disc`), widen/protect Multicast + Choke prefixes, and add an automated **Mixed-iLvl Exploit Audit** (e.g., high-iLvl projectile paired with low-iLvl `Double Shot` / `Sniper Choke` / Triggers).
   - **Opt-In Extended 60Hz Endgame Stress Suite (`npm run playtest:deep`)**: Extend `scripts/playtest.ts` (run on explicit request only) to simulate **Endless Dark stages (`D-1..D-50`)**, **Bounties**, a curated **Meta-Breaker S++ Gauntlet** (e.g., `2× Double Shot + Sniper Choke` variants), and a lightweight **Stateful Multi-Stage Progression Simulator** (evaluating drop uptake across 10+ stages at ~100–300× real-time speed in Node — no browser automation needed for balance verification).
   - **Live Telemetry Cross-Check**: Pull `v1.11.0+` Firestore telemetry to validate whether live S-tier clears confirm the low-iLvl modifier / projectile-dominance hypothesis.
2. **Itemization & Scaling Rework *(Workshop → Implement)***
   - **Restore Weapon Chassis Relevance**: Re-weight weapon scaling (`getSoftPowerScale` `0.30` exponent is currently too flat — `+10 iLvl` in Endless Dark adds only ~`4.9%` damage) via a stronger chassis power curve or a **Weapon Base Damage + Projectile Split**, paired with higher locked-slot iLvl bonuses so higher-iLvl weapons with awkward locks are genuine crafting candidates rather than auto-salvage.
   - **Tame Low-iLvl Modifier & Multicast Dominance**:
     - Introduce **diminishing returns** on stacked Attack Speed and stacked Multicasts within the same cast block (preventing multiplicative `2× Double Shot` + low-penalty runaway).
     - Add **Modifier iLvl Breakpoints** (and/or diegetic **"Outdated Module" efficiency lag** with a weathered amber border in Hangar when a modifier sits `>15 iLvl` behind its projectile or area level, offset by higher Bounty & locked-slot iLvl drops) — finalize the cleanest player-facing rule during Session 9 workshop before coding.
3. **AoE Trigger Interactions & Dead-Module Rescue**
   - Allow lingering AoE ticks (`Napalm Canister` fire zones and `Magneto-Snare` vortices) to proc `On-Hit` (and evaluate `On-Crit`) using a **low proc coefficient (`~0.18–0.25×` / per-zone ICD)** so AoE builds meaningfully participate in trigger chains without exploding Overcharge.
   - Surface and verify `On-Expire` triggers on AoE zone end (already wired in `ordnanceCombat.ts` — ensure Hangar tooltip/preview & balance analyzer reflect it accurately).
   - Rework **`0.45s Fuse` (`T45→`)** (currently `0/120` in `BALANCE_REPORT.md`) so it harmonizes cleanly with lingering AoE zones and delayed ordnance.

---

## Session 10 — Crafting Workbench Overhaul & Defense/Armor Crafting

*Elevate Craft Orbs from a cramped inline Hangar strip into a dedicated, rewarding crafting loop covering both Ordnance and Defense.*

### Goals
1. **Dedicated Crafting Workbench UI**
   - Add a clean **Workbench / Forge** view (accessible as a dedicated tab inside Hangar/Defense Bay) with clear orb counts, slot/cargo target picking, **side-by-side Before → After stat previews**, and explicit confirmation for destructive/permanent actions (`Rivet-Seal Forge`).
2. **Craft Orb Drop Rates & Weight Rebalance**
   - Make **Rivet-Breaker Torch (`remove_locked_mod`, Unlock)** as common as **Rivet-Seal Forge (`lock_upgrade_mod`, Lock)** (raise weight `14 → ~25–26`).
   - Make **Temper Forge (`upgrade_mod`, Upgrade)** slightly rarer (`24 → ~16–18`) so rarity/iLvl pushes remain high-excitement moments.
   - Modestly boost overall Bounty clear & combat Craft Orb drop odds (e.g., `16% / 28%` → `~22% / 36%` clear bonus) so crafting is an active Endless Dark pillar rather than a once-in-a-blue-moon event.
3. **Defense / Armor (Power Cube) Crafting**
   - Extend crafting orbs (or dedicated Defense Forge actions) to **Defense Power Cubes**: upgrading Cube rarity/iLvl, rerolling Cube synergy patterns/affixes, and helping players finish `3×3` / future `4×4` synergy puzzles deterministically.

---

## Session 11 — Direct Boss Sandbox, Nyx Encounter Overhaul & Deep Endless Dark Swarms

*Folds in the incomplete Session 3–4 Boss Runner, upgrades Arch-Baroness Nyx into a memorable multi-phase evolving encounter, and introduces true swarm enemies to Deep Endless Dark.*

### Goals
1. **Direct Boss Sandbox Runner** *(Carried over from Sessions 3–4)*
   - Dev Drawer launcher to drop straight into any Act Boss (`Baron`, `Arachne`, `Ignis`, `Purr-dition`) or **Nyx Form I–V** at Phase 1, 2, or 3 using either the current save loadout or an Act/Depth-matched benchmark kit.
   - Matching headless CLI runner (`npm run playtest -- --boss=<id> --form=<1-5>`) for automated dodgeability, laser-coverage, and TTK verification.
2. **Arch-Baroness Nyx (`boss_nyx_void`) Mechanical & Visual Overhaul**
   - **Side-Threatening Laser & Flank Pressure**: Fix Astrolabe Eclipse Beams (which currently sweep strictly inward through the center cone and never reach the arena edges) so beams track/sweep the player's hemisphere or pair with a dedicated **Flank-Cleave / Side-Sweep** attack that punishes edge-camping.
   - **Expanded Boss Decision Space**:
     - Add **dedicated safe-zone patterns** (e.g., Eclipse Sanctuary Ring / rotating safe sector) that reward spatial reading over raw DPS.
     - Add brief **invulnerable phase-transition setpieces** (`~2.5–3.5s` signature spectacle at `66%` and `33%` HP followed by a juicy stagger/punish window) so S-tier builds still engage with her evolving kit.
     - Give **Forms I–V** unmistakable mechanical escalations across D-10, D-20, D-30, D-40, and D-50.
   - **Visual Evolution** *(from `BACKLOG.md` §6–§7)*: Progressive Form I–V visual upgrades for Nyx + bespoke Eclipse Obsidian & Gold redraws for the remaining 3 T2 Act Bosses (`boss_arachne`, `boss_ignis`, `boss_purrdition`).
3. **Deep Endless Dark Genuine Swarm Enemies** *(Elevated from `BACKLOG.md` §6)*
   - Introduce fragile, high-headcount swarm formations (10–16 units) starting in **Deep Endless Dark (Depth 21+)** — e.g., **Void Mite / Eclipse Locust Flocks** using wrap-around cross-screen formations and/or fast flanking melee-dive chasers.
   - Enforce a **strict trigger proc coefficient (`~0.25–0.35×` or per-cast ICD)** on swarm units for `On-Hit`, `On-Crit`, and `On-Kill` so swarms reward AoE, Pierce, Fork, and Chain Lightning without triggering Overcharge lag or infinite cascade clears.

---

## Session 12+ — Post-Endless Dark Vision: *The Final Maw* & *The Eternal Light*

*Requires a dedicated design-workshop checkpoint before implementation — especially finalizing the Maw ↔ Eternal Light gameplay hook and checking live itemization telemetry from Sessions 9–11.*

### Core Pillars & Scope
1. **Narrative & Map Framing**
   - *The Final Maw* sits as the abyssal pit **beneath The Endless Dark** (accessible rapidly from the Descent Map / top nav once unlocked).
   - Reaching a milestone depth in The Final Maw (e.g., Maw Depth 10) breaks Barnaby through the void inversion into **The Eternal Light** — a radiant celestial post-endgame stage ladder with new backdrops, skies, and enemies — while Barnaby keeps diving back into the Maw to taunt it / harvest deeper Abyssal essence.
2. **True Endless Mode (*The Final Maw*) with Checkpoints & Dedicated Meta-Resource**
   - Checkpoint-based endless descent (e.g., clearing Depth 25 lets future runs launch at Depth 10) with a dedicated **Maw-exclusive boss** (not just recycled bosses).
   - Drops a dedicated incremental resource (scaling up with depth) spent on escalating upgrades + **depth-milestone unlocks**:
     - Incremental offense/defense upgrades & **Defense `4×4` Power Cube Grid slot unlocks** *(carried over from Session 6)*.
     - **Economy & Hunt Track**: Gilded Baron appearance odds, Bounty Warrant cadence/quality upgrades (carefully balanced so Bounties remain exciting events), and drop quality upgrades.
3. **Expanded Weapon Chassis Archetypes & Chase Gear** *(with `BACKLOG.md` §3)*
   - Standardize normal chassis ceiling at **9 slots**; introduce bespoke **Specialized Weapon Types** (potentially Bounty-exclusive or Maw-unlocked):
     - **10-Slot Heavy Chassis** (rare pinnacle frame),
     - **Low-Slot Powerhouse Chassis** (high base multiplier / special innate trait making 3–5 slot weapons endgame-viable),
     - **Elemental / Fire Chassis** (innate Burn/Scorch amplification),
     - **AoE / Blast Chassis** (innate radius & zone-synergy bonuses).
   - Un-table **1-Slot Build-Defining Keystone Relics** & **Mechanical Legendaries (`mythic`)** (`BACKLOG.md` §3) as Eternal Light / Pinnacle Maw chase drops.
4. **Maw ↔ Eternal Light Interplay *(Design Workshop Required Before Building)***
   - Evaluate the proposed *"zero item drops in Maw → push Eternal Light for gear → push Maw for meta-upgrades"* loop against alternative hooks (see `BACKLOG.md` §7 for candidate loop designs so we pick the sharpest, least-tedious endgame cadence).

---

## Deferred / Opportunistic Backlog
- **Alternating 2-Projectile Combo Bonus** (`BACKLOG.md` §4): Revisit if Session 9's itemization rework leaves multi-block dual-projectile chains underused.
- **Progressive Endless Dark Stratum Backdrops & Remaining T2 Secondary Mobs** (`BACKLOG.md` §6–§7): Opportunistic art polish passes.
- **Pinnacle Boss Rush Mode**: Reuse Session 11's Direct Boss Runner to offer a token-gated multi-boss gauntlet once Maw/Eternal Light stabilize.
