# Winghound — Multi-Session Development Roadmap

> **Updated**: `2026-12-08`  
> **Current Baseline Version**: `1.14.0`  
> **Companion Docs**: `DESIGN_BIBLE.md` · `BACKLOG.md` · `BALANCE_REPORT.md`

This roadmap tracks shipped milestones through `v1.14.0` and sequences the next wave of development sessions (Session 12+), folding in playtest feedback, incomplete items from earlier milestones, and newly elevated backlog priorities.

---

## Shipped Foundation (Sessions 1–7 · Through `v1.11.0`)

- **Session 1 — Versioned Live Telemetry & Campaign Signposting *(Shipped — 2026-12-03)***: Canonical versioning (`src/game/version.ts`), zero-PII Firebase Firestore telemetry with opt-out & admin export, and `farmingAdvisor.ts` targeted farming recommendations.
- **Session 2 — Gilded Baron Bazaar, Brass Scrip & 1930s Radio Chatter *(Shipped — 2026-12-03 · v1.8.0)***: Exponential Brass Scrip salvage economy, Act 2+ Gilded Baron encounter & calm post-wave dock, curated 6-slot Bazaar shelf with Special Deals, cockpit radio banter, and 5 painted portraits.
- **Sessions 3–4 — Act 1–4 Boss & Miniboss Mechanical Overhaul *(Shipped · Boss Sandbox completed in Session 11)***: Reworked Baron von Whiskers, Arachne von Silk, Ignis von Vulcan, and Lord Purr-dition with distinct telegraphs, beams, slams, and miniboss anti-circling; Direct Boss Sandbox Runner & CLI validator shipped in `v1.14.0`.
- **Session 5 — Mob & Boss Animation + Asset Polish + Music *(Shipped — 2026-12-03)***: 60fps procedural combat animation across all unit archetypes, painted loot crates, bespoke aviation SVG iconography, visual clarity controls, and procedural music engine.
- **Session 6 — The Endless Dark (D-1..D-50) & Enemy Armor Shells *(Partially Shipped · v1.9.x)***: 50-stage Endless Dark descent (`Area Lv 41–90`), Void enemy roster, Arch-Baroness Nyx (`boss_nyx_void`), fixed T2 guest packs (including faster `hell_gargoyle` hooks), Eclipse Obsidian & Kintsugi Gold Wave 1 redraws, and chance-based Enemy Armor Shells + Piercing Shred. *(Carried forward into Session 12: live `4×4` Defense Power Cube grid unlock progression.)*
- **Session 7 — Endgame Bounties, Sky Warden Tier, Craft Orbs & `v1.11.0` Balance Pass *(Shipped · v1.10.0–1.11.0)***: Endless Dark Bounty Warrants & 7 run-long mutators, Double Boss Bounties, Escrow Loot, Locked Loadouts, Sky Warden (`warden`) Epic tier, 5 Rare Craft Orbs, sub-`1.0×` Multicast ceiling, and upward Bounty enemy scaling for S/S+ builds.

---

## Session 8 — Combat Polish, Hangar QoL & Bounty UX Pass *(Shipped — 2026-12-07 · v1.11.1)*

*High-impact friction fixes, UI clarity upgrades, and quick mechanical wins completed ahead of the Session 9 itemization & balance pass.*

### Shipped Deliverables
1. **Combat & Visual Clarity Fixes**
   - **Gravity Well vs. Gilded Baron**: Granted `treasure_cat` pull immunity in `ordnanceCombat.ts` (`vortexZones`) so Magneto-Snare cannot CC or stall the Gilded Baron cargo barge.
   - **Pillar-Matched Active Defense Cube Outlines**: Replaced the uniform cyan active-synergy ring in `CubeGlyph.tsx` with pillar-matched high-visibility borders/rings/glows (Amber for Armor, Emerald for Evasion, Sky for Shield, Rose for Hull).
2. **Per-Weapon Loadout Memory & Salvage Locking** *(promoted from `BACKLOG.md` §5)*
   - **Per-Weapon Slot Memory**: Persisted `weaponLoadouts` (`weaponId -> slotIndex -> moduleId`) on `CampaignSaveState` (`useSortieLoadout.ts`, `useSavedProgress.ts`) with shared `resolveWeaponOpenSlots` preview/switch parity in `HangarModal.tsx`. Switching weapons snapshots outgoing slots and restores remembered layouts cleanly from active slots + cargo; brand-new chassis retain smart right-aligned carryover.
   - **Item Salvage Locking**: Added `locked?: boolean` and compact brass padlock toggles on Weapons, Ordnance Cargo, Defense Cube Cargo, and Bazaar Quick Salvage, protecting locked items from both single and bulk salvage.
3. **Bounty Indicator Clarity, Mutator Preview & Crosswind Rework**
   - **Badge Ordering & Upfront Mutator**: Put **`BOUNTY`** first on all Bounty badges/indicators (Descent Map nodes & tooltips, Launch Bar, mobile cards, and in-flight HUD encounter strip) and surfaced the active Bounty Mutator name + rule upfront before launch.
   - **Crosswind Hold Rework**: Buffed `crosswind` lateral gusts (`118 → 185 px/s`, `4.6s` cadence) and paired it with `hold_the_line` airspace beacons on pre-finale Bounty waves (`Crosswind Hold`, routing rewards cleanly through Escrow).
   - **Bounty Boss Hygiene**: Capped `boss_nyx_void` inside Bounties to **Form I–II** (`engine.ts`) and updated `getPrimaryBossKindForStage` (`bounties.ts`) so non-boss Endless Dark stages rotate across T2 Act Bosses rather than overwhelmingly spawning Nyx in Double Boss Bounties.

---

## Session 9 — Balance Harness Upgrade, Theorycraft Audit & Itemization Rework *(Shipped — 2026-12-07 · v1.12.0)*

*Upgraded the automated theorycraft & 60Hz stress suite first to capture a true "Before" baseline, then shipped the Endless Dark itemization, 4-axis diminishing returns, Calibration Lag, and Pulse Relay / AoE zone trigger rework.*

### Shipped Deliverables & Verified Before → After Metrics
1. **Upgraded Balance Harness, Deep 60Hz Suite & Legacy Telemetry Audit**
   - **Multi-Archetype Beam Search & Section 14 Audits (`scripts/balance.ts`)**: Replaced the hardcoded Flak prefix probe with 4-archetype probes (`rivet_bolt`, `flak_canister`, `arc_spark`, `sawtooth_disc`), protected Multicast+Choke & AoE+Pulse lanes, and added Section `14A–14D` exploit, weapon-scaling, Endless Dark reach, and 4-axis elasticity audits + Assertion 50 regression invariants (**50/50 assertions PASS, 0 low-outlier modules**).
   - **Extended 60Hz Stress Suite (`npm run playtest:deep`)**: Added Endless Dark Depth Ladder (`D-1/15/30/45`), Unupgraded Reach (`D-15 → D-21 & D-25`), Bounty & Double-Boss Stress Runs, and a Stateful Greedy-Upgrade Progression Simulator writing `playtest-logs/deep-stress-report.md`.
   - **Admin Telemetry Legacy Pull (`AdminTelemetryPanel.tsx`)**: Added an opt-in **"Include legacy (<1.11.0)"** checkbox alongside a Session 9 Audit Rollup (tier mix, Endless Dark weapon vs. avg loadout iLvl gap, median combat/boss DPS drift) in both the UI and Markdown export.
2. **Weapon Chassis Relevance, 4-Axis Diminishing Returns & Endless Dark Calibration Lag**
   - **Weapon Chassis Scaling (`progression.ts`, `catalog.ts`)**: Added `getWeaponChassisPowerScale` (`^0.34` Acts 1–4, `^0.72` on Endless Dark Lv 41–90 growth) and raised locked-slot iLvl bonuses (`+3` Campaign / `+4` Endless Dark). Weapon `+10 / +20 iLvl` gain in Endless Dark rose from **`+6.6% / +13.0%` → `+13.9% / +29.1%`**.
   - **4-Axis DR & No Parent Damage Double-Dip (`chainCompiler.ts`)**: Added hyperbolic DR on stacked Attack Speed & flat Cooldown Reduction (`-45ms+`), additive stacked Multicasts (`2×+2×=3`, `3×+2×=4`, cap `12`), Crit Chance (`>45%`) & Crit Multiplier (`>+0.55×`) DR, Trigger Depth `2–3` attenuation (`0.76× / 0.54×`) with `0.42×` heavy-payload trigger drag, and stopped parent positive `+Dmg%` modifiers from double-dipping into triggered child payloads. Endless Dark `S++` peak model ratio dropped from **`16.1×–17.2× B` → `6.9×–7.2× B`** (with 60Hz live `S++` at **`~1.8×–2.1×` B-tier**).
   - **Endless Dark Calibration Lag (`progression.ts`, `chainCompiler.ts`, `OrdnanceChainBench.tsx`)**: Support modules lagging `>20 iLvl` behind a `Lv 41+` weapon/projectile lose `-2%/iLvl` efficiency (floor `0.55×`, mechanics preserved; **Acts 1–4 100% exempt**), with diegetic amber borders and non-hue-only `Outdated · -X%` badges in Hangar. Mixed-iLvl exploit retention dropped from **`38–70%` → `13–42%`**.
3. **Pulse Relay Rework, AoE Zone Procs & Outlier Rescue**
   - **Pulse Relay (`fuse_timer_trigger` → `PLS→`)**: Reworked `0.45s Fuse` into **Pulse Relay** (preserving `archetypeId` for save compatibility), pulsing mid-flight (`0.55s`) and inside lingering AoE zones (`0.75s`, max 3 pulses).
   - **Lingering AoE Zone Triggers (`engineState.ts`, `ordnanceCombat.ts`, `balanceAnalyzer.ts`)**: Wired `On-Hit` and `On-Crit` evaluation into `FireZone` (Napalm) and `VortexZone` (Magneto-Snare) ticks (`0.22×` proc coeff, `0.45s` per-zone ICD). `AoE Napalm + Pulse` moved from **0/4 clears** in 60Hz `playtest:deep` to clearing D-1 and D-30 cleanly with **0/11 parity alerts & 4/4 endgame parity regressions PASS**.
   - **Zero Low Outliers**: Targeted tuning on `Pulse Relay`, `Double Shot`, `Sniper Choke`, `6-Way Nova`, `Magma Mortar`, `Thermal Overpressure`, `Napalm Canister`, `On Hit`, `On Crit`, `On Expire`, and `On Kill` cleared all low-outlier viability alerts (**4 → 0**).

---

## Session 10 — Crafting Workbench Overhaul & Defense/Armor Crafting *(Shipped — 2026-12-07 · v1.13.0)*

*Elevated Craft Orbs from a cramped inline Hangar strip into a dedicated Hangar Forge tab covering both Ordnance and Defense Power Cubes with deterministic previews and rebalanced acquisition.*

### Shipped Deliverables
1. **Dedicated Hangar Forge Tab (`ForgeWorkbench.tsx`, `HangarModal.tsx`)**
   - Added a 3rd top Hangar tab (`Weapons | Defense | Forge`) with live banked orb counts, 6-Orb Satchel, auto-filtered Target Gear Picker (`Weapons`, `Ordnance Modules`, `Defense Power Cubes` across equipped & cargo), side-by-side **Before → After** Anvil stat projections, live Defense Grid impact simulation for equipped Cubes, two-step confirmation guards for permanent actions (`Rivet-Seal Forge`, `Rivet-Breaker Torch`), and strict preservation of Salvage Locks (`locked`) across all crafts.
2. **Defense Power Cube Crafting & Deterministic *Gyro-Aligner* Orb (`craftOrbs.ts`, `defenseCatalog.ts`, `CraftOrbIcon.tsx`)**
   - Made **Temper Forge** (`upgrade_mod`) and **Flux Caliper** (`reroll_mod`) dual-use across both Ordnance Modules and Defense Power Cubes (preserving Cube pillar, synergy/Plain identity, and salvage lock).
   - Added the 6th Craft Orb, **Gyro-Aligner (`tune_cube_synergy`)**, with bespoke 1930s brass-and-emerald gimbal iconography allowing deterministic selection of any pillar spatial Synergy Trait or Plain High-Output (`+25%`) with live cell activation previews.
3. **Craft Orb Drop Weight Rebalance & Acquisition Cadence (`craftOrbs.ts`, `bounties.ts`, `engine.ts`)**
   - Rebalanced 6-orb weights (`Sum = 100`): **Socket Punch** `8`, **Rivet-Breaker Torch** `14 → 22` (1:1 parity with **Rivet-Seal Forge** `28 → 22`), **Temper Forge** `24 → 15`, **Flux Caliper** `26 → 18`, and **Gyro-Aligner** `15`.
   - Boosted Bounty clear bonus odds (`16% / 28%` → `22% / 36%`) and Bounty combat orb drops (`12% / 2.4%` → `16% / 3.2%`), plus added very rare non-Bounty Endless Dark physical orb drops (`4.5%` Boss / `0.6%` Elite).

---

## Session 11 — Direct Boss Sandbox, Nyx Encounter Overhaul & Deep Endless Dark Swarms *(Shipped — 2026-12-08 · v1.14.0)*

*Completed the Session 3–4 Boss Sandbox Runner, transformed Arch-Baroness Nyx into an evolving multi-phase centerpiece encounter with 3 painted chassis + 4/4 bespoke T2 Act Bosses, and launched Deep Endless Dark swarm formations.*

### Shipped Deliverables
1. **Direct Boss Sandbox Runner — UI, Engine & Headless CLI (`CampaignMap.tsx`, `HudOverlay.tsx`, `EndModal.tsx`, `useWinghoundEngine.ts`, `engine.ts`, `scripts/playtest.ts`)**
   - Upgraded the Dev Boss Test drawer into a **zero-save-mutation, zero-telemetry Direct Boss Sandbox** covering **Act 1–4 Campaign Bosses**, **Tier-2 Void-Touched Act Bosses** (`D-5`, `D-15`, `D-25`, `D-35`, `D-45`), and **Arch-Baroness Nyx Forms I–V** (`D-10`–`D-50`) with a **Starting Phase selector (`P1 · 100%` | `P2 · 66%` | `P3 · 33%`)**, transient **Calibrated Benchmark Kit** vs. **Keep Current Loadout** toggle, and in-flight/pause **Reset & Phase 1/2/3 Jump** controls.
   - Shipped the matching headless CLI validator (`npm run playtest -- --boss=<id> --form=<1-5> --phase=<1-3> --tier2`) with Sanctuary-aware Pilot AI and per-source damage/setpiece telemetry.
2. **Arch-Baroness Nyx Mechanical & Visual Overhaul + 3 Remaining T2 Act Boss Redraws (`endlessDarkVoid.ts`, `hazardsSystem.ts`, `hazardsRenderer.ts`, `entitiesRenderer.ts`, `ordnanceCombat.ts`, `sprites.ts`)**
   - **3s Invulnerable Sanctuary Setpieces → 2.8s `+35%` Stagger Punish**: Hard `66.5%` / `33.5%` HP transition floors guarantee Nyx plays her **Eclipse Sanctuary Ring** (P1→2 & Forms I–II P2→3) and **Rotating 90° Sanctuary Sector** (Forms III–V P2→3) setpieces before shattering into a golden **Staggered (`+35%` damage)** punish window with non-hue-only canvas & HUD signposting.
   - **Side-Threatening Astrolabe Beams & Lunar Flank-Cleave**: Reworked Form III+ Astrolabe Beams to alternate between **Outward Edge-Sweeps** and **Hemisphere-Anchored Scissor Beams** (`minSweep=34°`), paired with Form II+ **Lunar Flank-Cleave** (`lunar_cleave` radio cues) punishing arena edge-camping (`29/29 boss-audit PASS`).
   - **Visual Evolution & 4/4 T2 Boss Redraws**: Added 2 painted Nyx chassis evolutions (`boss_nyx_awakened`, `boss_nyx_ascendant`) with live Form I–V overlays, plus bespoke Eclipse Obsidian & Kintsugi Gold redraws for T2 `boss_arachne`, `boss_ignis`, and `boss_purrdition`.
3. **Deep Endless Dark Swarm Formations (`endlessDarkSwarms.ts`, `ordnanceCombat.ts`, `progression.ts`, `engine.ts`)**
   - Added **Void Kitten-Mite** (`void_mite`, painted sprite, 10–14 flanking melee-dive packs) and **Eclipse Locust** (`void_locust`, layered procedural Canvas craft, 10–16 sinusoidal wrap-around ribbons) to Depth 21+ waves (`20/20 mob-audit --strict-uniqueness PASS`, `0` overlap pairs).
   - Enforced a strict **`0.30×` trigger proc coefficient + `0.08s` swarm trigger ICD** across `On-Hit`, `On-Crit`, `On-Kill`, Vortex, and FireZone ticks, `0%` armor shells, and a **unified 1-drop pack-clear loot roll** preventing lag and loot floods.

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
