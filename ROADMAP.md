# Winghound — Multi-Session Development Roadmap

> **Updated**: `2026-12-19`  
> **Current Baseline Version**: `1.17.0`  
> **Companion Docs**: `DESIGN_BIBLE.md` · `BACKLOG.md` · `BALANCE_REPORT.md`

This roadmap tracks shipped milestones through `v1.16.0` and sequences future development sessions (Session 12C+), folding in playtest feedback, incomplete items from earlier milestones, and newly elevated backlog priorities.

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

## Session 12A — *The Final Maw*, Abyssal Refit Ledger, Charybdis & Specialized Weapon Chassis *(Shipped — 2026-12-09 · v1.15.0)*

*Delivered the post-Endless Dark abyssal descent beneath D-50, 4-track permanent Abyssal Refits (including live `3×4`/`4×4` Defense Bulkhead unlocks and purchasable deeper Drop-Winch starts), apex boss Leviathan-Cat Charybdis, and beam-search-calibrated Specialized Weapon Chassis with strict max-1 Socket Punch.*

### Shipped Deliverables & Verified Metrics
1. ***The Final Maw* Endless Abyssal Descent & Currency-Wave / Boss-Chase Loop (`mawUpgrades.ts`, `engine.ts`, `FinalMawModal.tsx`, `CampaignMap.tsx`)**
   - Unlocks after clearing Endless Dark D-50 (`dark-50`, plus 1-click Dev Jump & Direct Charybdis Boss Sandbox in Settings).
   - Non-boss depths (`M-1..4, M-6..9…`) run brisk 2-wave high-tension Abyssal Shard harvests with zero gear clutter and depth-scaling Shard yields; every 5th depth (`M-5, M-10, M-15…`) pits Barnaby against **Leviathan-Cat Charybdis** for **Boss-Only Chase Drops** (unlocked Specialized Weapon Chassis, Sky Warden modules/cubes, guaranteed Craft Orb caches, and heavy Shard troves).
   - **Void Inversion Breach at Depth 10**: Clearing `M-10` opens the Void Inversion narrative milestone and enables the **Celestial Compass** refit node staging Session 12B (*The Eternal Light*).
2. **4-Track Abyssal Refit Ledger (`mawUpgrades.ts`, `FinalMawModal.tsx`, `defenseCatalog.ts`, `PowerCubeMatrix.tsx`, `bounties.ts`)**
   - **Descent Track**: Purchasable **Abyssal Drop-Winch** deeper launch depths (`M-1 → M-6 → M-11 → M-16 → M-21`, gated on clearing `M-10/M-20/M-30/M-40` + exponentially scaling Shards), **Abyssal Harvester** (Shard yield), and **Maw Taunt Resonance** (risk/reward tiers).
   - **Bulkhead Track**: Live **`3×4` Defense Bulkhead** (`M-5`) and **`4×4` Defense Bulkhead** (`M-15`) grid expansions (preserving existing `3×3` cube coordinates cleanly, `<100%` ARM/EVA caps enforced: `20,059 EHP`, `78%` ARM, `39%` EVA at full `4×4` maxed refits) plus finite exponentially-priced Hull Plating, Aether Capacitor, and Synergy Conduit ranks.
   - **Foundry Track**: Unlocks the **4 Specialized Weapon Chassis Blueprints**, **Calibration Lag Dampener**, and finite Breech Calibration, Overcharge Condenser, and AP Rifling ranks.
   - **Hunt Track**: Finite Baron Radar, Warrant Cartography, Warden's Eye, and **Bounty Blueprint Dispatch** (adding unlocked Specialized Chassis into Endless Dark Bounty boss pools) plus the **Celestial Compass** gate for *The Eternal Light*.
3. **Apex Boss — Leviathan-Cat Charybdis (`mawBoss.ts`, `hazardsSystem.ts`, `hazardsRenderer.ts`, `scripts/bossAudit.ts`)**
   - Solo 3-phase angler-catfish dreadnought (`0` adds) with painted sprite (`boss_maw_leviathan`), bespoke Maw trench arena (`arena_final_maw_trench`), and 100% unique mechanics: **Abyssal Lantern Lures** emitting pulsing **Notched Ring-Gates** (`±0.56 rad` safe-angle gap), **Lateral Maw Jaw-Snap Cross-Barrage Rails**, and **Crescent Tidal Fans** (`35/35 boss-audit PASS`, `0` safe spots, `0` overlap with all 5 prior bosses).
4. **9-Slot Standard Cap, 4 Beam-Search-Calibrated Specialized Weapon Chassis & Strict Max-1 Socket Punch (`catalog.ts`, `chainCompiler.ts`, `craftOrbs.ts`, `ForgeWorkbench.tsx`, `scripts/balance.ts`)**
   - Standardized regular weapon chassis at **9 slots max**; enforced a strict **max 1 Socket Punch per weapon** (`weapon.socketPunched`, persisted and surfaced cleanly in Hangar & Forge).
   - Shipped 4 build-around Maw-unlocked chassis empirically calibrated via production `sweepBeamSearch` (`iLvl 90 Ace`, `beamWidth=36`, **51/51 balance assertions PASS**, `0/17` parity alerts):
     - **Ace's Pocket Howitzer (`compact_powerhouse`, 4–5 slots)**: `2.75×` dmg, `1.30×` cadence, `+25%` Crit Mult, zero Calibration Lag (`0.92×` of Std9 peak).
     - **Furnace-Core Igniter (`thermal_igniter`, 8–9 slots)**: Primary ignite `20%/s (2.2s)`, `+25%` Burn/Scorch, `+12%` vs Burning, `+15%` Zone DPS (`1.02×` of Std9 peak).
     - **Siege-Mortar Broadhead (`blast_broadhead`, 8–9 slots)**: `+35%` Blast/Zone Radius, `+25%` Zone Duration, `0.30s` Zone Trigger ICD (`0.85×` ST / `0.83×` SW of Std9).
     - **Dreadnought Ten-Bore (`heavy_ten_bore`, 9–10 slots)**: `0.85×` dmg, `0.82×` cadence, `-20%` Trigger Cast-Time Drag (`0.93×` of Std9 peak — verified not to overpower 9-slot frames).

---

## Session 12B — *The Eternal Light* Twin Endgame, Keystone Relics & Unified Guidance *(Shipped — 2026-12-10 · v1.16.0)*

*Elevated The Eternal Light into Winghound's extended, repeatable **Twin Endgame** pillar alongside The Final Maw — pairing a 10-Stage Radiant Spire × 5 Solar Crown Ascension Ranks (`Area Lv 91–140`), 3 non-splitting Celestial mobs, pinnacle boss Arch-Seraph Solarius, 1-Slot Keystone Relics with Solar Seals Awakening & Imprints, and unified player guidance.*

### Shipped Deliverables & Verified Metrics
1. **Twin Endgame Spire Ladder (`L-1..L-10` × Solar Crowns `I–V`, Area Lv 91–140)**
   - Unlocks after breaching Maw `M-10` Void Inversion + unlocking **Celestial Compass** (plus 1-click Dev Unlock in Settings); players alternate between **The Final Maw** (Abyssal Shards, `3×4`/`4×4` Bulkhead, Specialized Chassis) and **The Eternal Light** (`iLvl 91–140` drops, Keystone Relics, Solar Seals).
   - **5 Solar Crown Ascension Ranks (`Crown I–V`)** escalate enemy resilience, cadence, and Solar Seal yields (`1.0× → 1.55× → 2.35× → 3.5× → 5.2×`), unlocking the next Crown upon defeating **Arch-Seraph Solarius (Crown of Dawn)** on `L-10`. Standard weapon slot caps stay strictly invariant (`9` max; `10` for Ten-Bore).
2. **Celestial Squadron & Solo Pinnacle Boss — Arch-Seraph Solarius (`eternalLightCelestials.ts`, `solariusBoss.ts`, `hazardsSystem.ts`)**
   - 3 mechanically distinct, non-splitting Celestial mobs with painted 1930s gouache sprites: **Choir-Hawk Ragdoll** (`light_seraph_ragdoll`, delayed velocity-led Prism Tripwires), **Bastion British Shorthair** (`light_bastion_shorthair`, rotating frontal Solar Shield + wall-ricochet Sun-Discs), and **Oracle Birman** (`light_oracle_birman`, expanding 52° Notched Halo-Mines + braking/curving Solar Sickles) — **`23/23 mob-audit --strict-uniqueness PASS`**, `0` overlap pairs, `6/6` Acts pass anti-strafe gate.
   - **Arch-Seraph Solarius** (`boss_solarius_light`, solo 0-add boss on `L-5` Aspect I & `L-10` Crown of Dawn + Direct Boss Sandbox Row 5): **Refracted Prism Relay Pylons**, **Choir Pendulum Curtains**, and **Notched Halo-Mines + Wall-Ricochet Sun-Discs** — **`41/41 boss-audit PASS`**, `0` safe spots, `0` shared specials across all 7 bosses.
3. **1-Slot Build-Defining Keystone Relics & Solar Seals Awakening (`defenseCatalog.ts`, `defenseCompiler.ts`, `RelicRackPanel.tsx`, `KeystoneRelicForgePanel.tsx`)**
   - Un-tabled Defensive Relics exclusively into Eternal Light endgame (`BOSS_RELIC_DROP_CHANCE = 0` in Acts 1–4 / Endless Dark) with **`RELIC_SLOT_COUNT = 1`** and **13 Endgame Keystones** (11 reworked build-around originals + **Solar Astrolabe** & **Cathedral Refractor**).
   - Added **Solar Seals** currency, **Rank 1–5 Awakening** (Rank 3 Secondary Keystone Twist, Rank 4 2nd Celestial Imprint slot + lockable rerolls at `95`/`190` Seals, Rank 5 `1.25×` Solar Apex), Relic Lock & Salvage to Solar Seals, and verified `< 100%` defense cap safety at Rank 5 + `4×4` iLvl 140 Bulkhead (`ARM=86%`, `EVA=67%`, **53/53 balance assertions PASS**).
4. **Unified Player Guidance & Hangar Low Wave-Clear Callouts (`farmingAdvisor.ts`, `OrdnanceChainBench.tsx`, `SettingsModal.tsx`)**
   - Added persisted `playerGuidanceEnabled` toggle in Settings gating both Campaign/Post-Defeat farming recommendations and Hangar low wave-clear coaching (`>= 3` filled slots & `swarmDps < singleTargetDps * 1.15`, with Barnaby Mechanic chatter & inline **"Hide Tips"** silence control).

---

## Session 12C — 360° Arena, Hitbox Feel, Enemy Differentiation & New-Player Clarity *(Shipped — 2026-12-18 · v1.17.0)*

*Outcome of a gameplay and codebase review: commit to the 16:9 screen as a real 360° arena, make the hitbox predictable without "bullets pass through me", start retiring the split-bullet monoculture, and make the Hangar readable for new pilots.*

1. **360° Sky Arena**: spawn director (`engine/spawnDirector.ts`) with stage-weighted edges, edge-hug avoidance, `arenaBounds`-aware entries (no spawns through canyon/ceiling walls), `0.9s` chevrons + universal `0.65s` grace on every regular edge spawn, standoff anchors around Barnaby, centred start. Bottom-spawn bugs fixed; EMP squall, treasure cat, bounty rival and Hold-the-Line made direction-agnostic. Phones must be landscape during sorties.
2. **Bosses in the Arena**: still top-anchored set pieces, but aim clamps removed, curtains centred on a tracked bearing, and a telegraphed close-quarters ring punishes parking above/on a boss. Nyx's +10% HP reverted (`2880 → 2620` base) and the Eclipse Sanctuary out-of-zone pulse toned down (`44 → 28` base dmg, `0.52s → 0.62s`).
3. **Hitbox & Skim**: core `10.8 → 8px`, wing capsule `19.5/5.8 → 12.5/4px`; cosmetic near-miss skim spark/flutter/whff; `16px` body-contact radius; optional Show Hitbox toggle.
4. **Enemy Differentiation (iteration 1)**: `calico_bomber` Yarn-Snare Ring, `magma_tortie` Slag Bank-Shot; T1 split users `3 → 1`.
5. **Readability**: calm blurred/desaturated combat backdrops, Barnaby under-glow, HUD panels fade over danger, chatter waits behind briefings; Hangar chain readout, glossary popovers, de-duplicated stats, progressive disclosure, "Explain my build".
6. **Maintainability**: `oxlint` in `npm run lint`, deferred enemy removal, `enemies/enemyMeta.ts` boss table, new unit tests. Remaining refactor plan in `BACKLOG.md` §12; arena and enemy follow-ups in §9 / §9b.

---

## Session 12D — Warrants, Factions & Forge *(Done — `BOUNTY_FORGE_WORKSHOP.md`)*

- **Phase 0 — Arena alignment *(Done)***: Pincer Swarm replaces the 360° Swarm; High-Altitude zoom `0.875` with farther standoff rings.
- **Phase 1 — Narrative foundation *(Done)***: four warrant issuers (`src/game/factions.ts`: Winghound Post, Cloudline Underwriters, Sky-Treasury Audit Desk, Gilded Baron) with SVG crest speakers; every contract carries a faction and a Named Mark (optional fields, no save bump); Warrant Dossier modal (on contract creation; moved to accept in Phase 2); Odile's one-time "Winghound No. 7" dossier; the `bounty_rival` is now Rook Calloway with tiered lines; faction stamps in the debrief. Decision record `docs/decisions/0005`.
- **Phase 2 — Warrant Board, Sealed Writs, payouts & Standing *(Done, save v5)***: warrant drops / Bazaar purchases / the free first warrant grant Sealed Writs (cap 5, overflow → Scrip); unsealing rolls 3 offers from 3 distinct issuers (4 at Post R5) that persist on the writ; accept 1 (dossier on accept), burn active contracts for 25% of a writ's price. v2 contracts advertise guaranteed Forge tools from the issuer's specialty list and roll bonus/combat tools from the issuer's ×3 pool (~1.79 tools/clear at R1–3, was ~1.21). Standing ranks 1–5 with Faction Counters (Re-route, Appraisal, Requisition; Swap Table placeholder), R4 double advertising, R5 Franked Writs / Indemnity / Bullion Grade flag. Contested Claims (15%) with `slighted`/`winback` voice pools. Rook counters in `warrantBoard.rival`. Graft Torch / Infusion Core inventory keys (effects in Phase 3). Decision record `docs/decisions/0006`.
- **Phase 3 — Forge v2 *(Done, no save bump)***: "Craft Orbs" are now **Forge Tools**. Temper Flux and Rivet-Seal keep affixes (only new slots roll); Calibrator shows 3 candidate sets plus keep-current (Hold costs 2, persisted choice); Graft Torch and Infusion Core unlocked by Buster's Forge Notes; Rivet Reclaim; the Baron's Swap Table (Bazaar + Warrant Board R3); Buster's Forge Notes drawer; the Winghound Seal **Masterwork** bench (tuned by the §6.5 gate: weapon ×1.05 / ×1.05 / +0.15, affix ×1.3); dynamic crafting cap 96–140 (`craftCap.ts`); structured cube affixes. Decision record `docs/decisions/0007`.
- **Phase 4 — Bounties across the Maw & Eternal Light *(Done, no save bump)***: writs from Endless Dark, Final Maw (Charybdis depths 30%, harvests 5%) and Spire clears (L-5/L-9 22%, others 6%, never L-10) with shared +4.5% pity, stamped on the debrief. Contracts on Charybdis depths among the last 15 cleared (`maw-N`, Charybdis primary, never doubled) and Spire L-1..L-9 of the highest Crown (act-boss Marks; Solarius never a target); a writ's offers spread across pillars. Scaling keys off the contract stage's area level (tier deltas unchanged, loot ≤140, enemies ≤148; Overclock copy "Bounties roll higher"). Strongbox adds Abyssal Shards (2.75× the depth's jackpot) or Solar Seals (10× the stage's clear Seals), forfeited on failure: Bounties add +21.4% Shards/h and +20.5% Seals/h for an A-tier build. Pillar offer/accept voice + Rook pillar arrivals, pillar badges on the board, Maw console / Spire contract strips. Decision record `docs/decisions/0008`.
- **Phase 5 — Case Files, Rook's arc & Warrant No. 7 *(Done, no save bump)***: `src/game/caseFiles.ts` holds four issuer files (Dead Letters, Act of Weather, In Triplicate, Off the Books; R2/R3/R4 steps), "Calloway's Ante" (opens after Baron step 2 or 5 Rook run-ins) and the M-5 capstone "Buster's Last Writ", with every dossier/debrief line authored. Posting is derived from progress: free pinned offers on the board (take an active slot, never contested, ignore the attempt limit, `'frontier'` resolves at post time), launch dossiers once per step even with briefings off, +25 Standing, first-clear tools + Scrip, a Forge Note on each file's finale. Issuers with a pending step are skipped on writs (min 2 offers). New roaming boss **Rook Calloway** (`boss_rook`): edge-chevron dives, decoy crates, strafing lanes on `bossAimAxis`, last-ante frenzy; also Rook's stalker turn and a boosted raid. Engine options for authored contracts (2-round Boss Rush, forced evolution tiers, per-boss HP scales, forced second mutator, finale boss, pre-doubled Heist). Capstone: Nyx Form V → Charybdis at 85%, Overcharged + 1 of 3 chosen conditions, pinned and sealed until M-4 is cleared; grants *The Seal* + an Infusion Core. Rook's Tips (every 5th writ post-arc, 5-offer cap). Case Files panel with re-readable reveals; dev "jump to case step" / "complete all" / "serve at finale". Decision record `docs/decisions/0009`.

---

## Session 12E — First-Flight Onboarding & Zero-Pause Tutorial Overhaul *(Shipped — 2026-12-19 · v1.17.0)*

*Replaced combat-pausing tutorial modals and hand-holding multi-step spotlights with an in-flight payoff, one goal-framed Hangar lesson, generic new-tab spotlights, centralized copy budgets, and extracted tutorial orchestration.*

1. **Zero Combat Pauses (`useTutorials.ts`, `HudOverlay.tsx`)**: Removed all tutorial `setCombatPaused` calls and blocking combat spotlight modals across Stage 1-1, Stage 1-2 Defense, Act 3 Armor Shell, and Bullet Visibility. Extracted all tutorial state, delayed timers, and telemetry out of `App.tsx` into `src/hooks/useTutorials.ts` (R9).
2. **Stage 1-1 Live Payoff & First-Hangar Goal Lesson (`tutorialTriggers.ts`, `useSortieLoadout.ts`, `HangarModal.tsx`, `CampaignMap.tsx`)**: Scooping 1-1's `On Hit` crate auto-equips it into Slot 1 (`Rivet Bolt → On Hit → Arc Spark`) with a bypass-hold Barnaby radio line. First-ever 1-1 clear grants a guaranteed `iLvl 1` Standard **Flak Canister** and pulses the debrief Hangar button. Opening the Hangar runs a 2-card goal-framed lesson (Card 1 points at the chain readout; Card 2 asks the player to slot a module and reveals highlights only after ~8 s of inactivity or a wrong action; Done displays a Before → After chain readout and DPS/rate delta).
3. **Generic First-Seen Tab Spotlights & Copy Discipline (`tutorialCopy.ts`, `glossary.ts`, `saveMigration.ts`)**: Replaced the 3-step Defense Hangar tutorial with a single calm-window HUD notice plus a generic first-seen spotlight registry (`hangar_defense_tab`, `hangar_cargo_filters`, `hangar_forge_tab`, each ≤ 25 words) persisted in `SavedProgress.seenSpotlights` with legacy-flag migration so veteran saves see zero new popups. Shortened Armor (≤ 14 words + `<Term>`s + radio line), Void-Decay (1 sentence + `<Term>` lag table), Forge (retired "Craft Forge"), and Bounty/Writ spotlights; added automated Vitest word-limit enforcement (`tutorialCopy.test.ts`) and `trackTutorialEvent` telemetry (`telemetry.ts`). Decision record `docs/decisions/0010`.

## Session 12F — Endless Dark Schematics, Campaign Re-pacing & Bolas Cut *(Shipped — 2026-12-20 · v1.17.0, save v6)*

*Gave the Endless Dark a persistent goal: the arsenal it adds is unlocked depth by depth through Schematics. Ordnance expansion plan Phase 2.*

1. **Schematics (`schematics.ts`)**: 14 schematics across D-5..D-45 tiers (D-50 reserved for new archetypes). Bought for Brass Scrip at the new Hangar **Drafting Table** tab at ~3.5 measured clears each (`npm run scrip-audit`), claimed with free veteran picks (one per already-cleared tier), or won as advertised warrant rewards (~20% of endgame offers, max one per writ, next-tier early access). A warrant never pays an owned schematic: it pays another unowned one, or none once all are owned, and writs stop advertising them at that point.
2. **Campaign re-paced (`campaign.ts`)**: Acts 1–4 teach physical, Fire and Lightning ordnance (Act 1 back to Rivet, Flak, Arc Spark). The Ice and Acid families, Carbon-Arc Searchlight, Magneto-Snare, Delayed Afterburner and Clockwork Escort are Endless Dark schematics.
3. **One drop-pool gate**: engine drops, Bazaar shelves and rerolls, bounty caches and riveted weapon slots all go through `isModuleInDropPool`; generator defaults exclude schematic modules.
4. **Cable-Cutter Bolas cut**: blueprint, tether runtime, rendering and analyzer code removed; saved Bolas items convert to Arc Spark (same id, level, rarity, lock).
5. **Descent map and debrief**: "Next schematics" callout on the Endless Dark chart; tier clears and warrant payouts are called out on the debrief. Decision record `docs/decisions/0012`.

---

## Deferred / Next Candidates (Session 12D+)
- **Enemy Differentiation Iterations** (`BACKLOG.md` §9, *priority*): `void_maine_coon` tripwire lattice, `spider_fang` edge-normal rappel + boomerang sickles, T2/miniboss escalations.
- **Roaming Bosses** (`BACKLOG.md` §9b): convert bosses one at a time from top-anchored to roaming anchors (Nyx, Charybdis first).
- **Mechanical Legendaries (`mythic`)** (`BACKLOG.md` §3): Bespoke mechanical twists on Legendary modifiers and signature firing mechanics on Legendary weapon chassis (explicitly deferred from 12B to keep chase loops crisp).
- **Ordnance Flow / Manifold Modules**: Additional late-game chain manipulation primitives once Twin Endgame telemetry matures.
- **Alternating 2-Projectile Combo Bonus** (`BACKLOG.md` §4): Revisit if multi-block dual-projectile chains remain underused.
- **Pinnacle Boss Rush Mode**: Reuse Direct Boss Sandbox to offer a token-gated multi-boss gauntlet (Act 1–4 → Nyx → Charybdis → Solarius).
