# Winghound Development Backlog

> **Active Multi-Session Plan**: See `ROADMAP.md` (`v1.16.0` baseline) for the prioritized milestone sequence:
> - **Session 8 *(Shipped · v1.11.1)***: Combat Polish, Per-Weapon Loadout Memory, Salvage Locking & Bounty UX/Crosswind Rework
> - **Session 9 *(Shipped · v1.12.0)***: Balance Harness & 60Hz Stress Suite Upgrade, Itemization/Scaling Rework & AoE Trigger Interactions
> - **Session 10 *(Shipped · v1.13.0)***: Dedicated Crafting Workbench, Craft Orb Rebalance & Defense/Armor Cube Crafting
> - **Session 11 *(Shipped · v1.14.0)***: Direct Boss Sandbox Runner, Nyx Mechanical/Visual Overhaul & Deep Endless Dark Swarms
> - **Session 12A *(Shipped · v1.15.0)***: *The Final Maw*, 4-Track Abyssal Refit Ledger (`3×4`/`4×4` Bulkhead, Drop-Winch), Leviathan-Cat Charybdis & 4 Specialized Weapon Chassis (strict max-1 Socket Punch)
> - **Session 12B *(Shipped · v1.16.0)***: *The Eternal Light* Twin Endgame (`L-1..L-10` × Solar Crowns `I–V`, Area Lv 91–140), Celestial Squadron & Arch-Seraph Solarius, 1-Slot Keystone Relics (`13` Keystones + Solar Seals Rank 1–5 Awakening & Imprints), & Unified Player Guidance + Low Wave-Clear Callouts

Tracked design, content, visual, and mechanical improvements deferred for future passes or scheduled into upcoming milestones.

---

## 1. Visuals & Art Polish

### Enemy Animations & Asset Quality Pass *(Shipped — 2026-12-03)*
- **Status**: Shipped 60fps layered & procedural animations across all 17 enemy/boss archetypes and Barnaby (`src/game/unitAnimations.ts`, `enemyRegistry.ts`, `renderer.ts`) — including spinning propellers, articulated skittering spider legs, wingbeat cycles, flickering flame wisps, orbiting occult orbs, telegraph crouch/charge cues, firing recoil & muzzle flashes, boss Phase 2–3 fracture overlays & shockwaves, Barnaby's billowing silk scarf & wingtip slipstreams, and biome-themed multi-layer death bursts (`feather`, `smoke`, `web`, `shard`, `spark`, `coin`). Also upgraded in-world loot crates to 4 painted 1930s gouache chroma-key sprites, replaced `ItemTypeIcon` Lucide glyphs with bespoke aviation SVG emblems, and added an analog VU meter to `RadioChatterOverlay`.
- **Remaining Stretch Polish**: Multi-frame hand-painted spritesheets or flipbook explosion sheets remain optional future upgrades tracked in `DESIGN_BIBLE.md` §4.4.

### Custom Module, Weapon, Sky Event & Defense Cube Assets *(Shipped — 2026-12-02)*
- **Status**: Shipped bespoke 1930s gouache & ink painted assets for all 4 Defense Power Cubes (`PowerCubeIcon`), plus bespoke SVG iconography for all 10 Modifiers, 3 Multicasts, 6 Triggers (`ModuleIcon`), 9 Weapon Chassis (`WeaponIcon`), 5 Sky Events (`SkyEventIcon`), and 11 Relics (`RelicIcon`) across the Hangar, Defense Bay, HUD chain strip, Campaign Launch Bar, and EndModal.
- **Ongoing Tracking**: Future art upgrades (e.g., painted weapon plates, painted relic raster art when un-tabled, and acoustic foley/music) are tracked candidly in `DESIGN_BIBLE.md` §4.4 (*Living Asset Quality Register*).

### Boss Sprite Continuity & Silhouette Art Pass *(Shipped — 2026-12-10)*
- **Nyx Form III–IV (`boss_nyx_awakened`)**: Repainted (`boss_nyx_awakened_v2_1796911239877.jpg`) as a crowned obsidian celestial sphynx with sweeping brass-ribbed solar wings, bridging `boss_nyx_void` Form I–II → `boss_nyx_ascendant` Form V seamlessly.
- **T2 Void-Touched Baron (`t2_boss_zeppelin`)**: Repainted (`t2_boss_zeppelin_v2_1796911243067.jpg`) with a bold `70/30` Eclipse Baron commander prow silhouette (Pickelhaube, monocle, kintsugi-gold mustache) matching T2 Arachne, T2 Ignis, T2 Purr-dition, and Charybdis.

### Portrait Coverage & Reactive Expressions Pass *(Shipped — 2026-12-11)*
- **100% Painted Radio Portraits (10/10)**: Wired `charybdis` to `portrait_charybdis_maw_1796833547109.jpg` and replaced `solarius`'s green-screen combat sprite with a dedicated 1:1 painted portrait (`portrait_solarius_light_1797043596528.jpg`). Zero green-screen combat cutouts remain in `RADIO_SPEAKERS`.
- **Reactive Portrait Moods & Expression Switching**: Added `PortraitMood` (`neutral`, `talking`, `fierce`, `proud`, `alert`, `smug`) + `resolveRadioPortraitMood` in `src/game/radioChatter.ts`, wired Barnaby's 3 painted expression portraits into `RADIO_SPEAKERS.barnaby.expressionPortraits`, and upgraded `SpeakerPortrait` (`RadioChatterOverlay.tsx`), `BazaarModal.tsx`, and `EndModal.tsx` debriefs with reduced-motion-safe speaking/mood animations and brass-pinned rim treatments.

### Sprite Pipeline, Multi-Frame Animations & Livery Consistency Pass *(100% Combat Roster Shipped — 35/35 Animated · 2026-12-12)*
- **Shipped (100% of Combat Roster — 35/35 Units)**:
  - **Multi-Frame Sprite Pipeline (`src/game/sprites.ts`, `src/game/enemies/shared.ts`)**: Variable-width horizontal spritesheet slicing (`findHorizontalSpriteSegments` + `sliceChromaKeyHorizontalSheet` with unified height-based world scaling, per-frame de-rotation, and optional Frame 0 canonical splicing) plus 11 load-time 3-frame articulated keyframe pose generators (`bakeArticulatedCanvases`) covering both standard and Tier-2 Void-Touched bespoke sprites (`applyBespokeT2PosesIfReady`).
  - **11 Hand-Painted 3-Frame Horizontal Sheets (All 8 Bosses + Barnaby + Tabby Scout + Treasure Cat)**:
    - `player_barnaby` (`player_barnaby_sheet_1797043597962.jpg`): Left-bank / level / right-bank frames — **also resolves Barnaby's livery mismatch** to match the title key art (brass/gold biplane with crimson trim).
    - `tabby_scout` (`tabby_scout_sheet_1797043604751.jpg`): Left-bank / level dive / shoulder-blaster firing pose.
    - `treasure_cat` (`treasure_cat_sheet_1797064033518.jpg`): Smug monocled glide / startled banking pouch-hug / panicked coin-spill turbo-flee.
    - `boss_zeppelin` (`boss_zeppelin_sheet_1797043605393.jpg`): Patrol / glowing prow charge / fanged broadside recoil.
    - `boss_arachne` (`boss_arachne_sheet_1797064030684.jpg`): Stately crystal-web loom / coiled amethyst spinneret charge / splayed 8-leg snarl.
    - `boss_ignis` (`boss_ignis_sheet_1797064032657.jpg`, with pristine `boss_ignis_cat_v2` spliced into Frame 0): Hover / hunched blazing furnace bellows / wide-winged magma eruption roar.
    - `boss_purrdition` (`boss_purrdition_sheet_1797064024618.jpg`): Hovering crimson bat-wing stance / raised wings with golden lightning arcs / wide-winged roaring hellfire breath.
    - `boss_nyx_awakened` (`boss_nyx_sheet_1797043605832.jpg`): Swept-back glide / wide-spread celestial wings / forward-wrapped eclipse cast.
    - `boss_vault_king` (`boss_vault_king_sheet_1797064028203.jpg`): Closed brass vault patrol / open bullion-spilling bay / snarling wide-open vault cannon barrage.
    - `boss_maw_leviathan` (`boss_maw_leviathan_sheet_1797064029407.jpg`): Sleek abyssal patrol / blazing dorsal lantern & parting jaws / swung angler lure & wide fanged jaw chomp.
    - `boss_solarius_light` (`boss_solarius_sheet_1797043601129.jpg`): High-angle 3/4 overhead cathedral dreadnought (glide / molten-gold charge / radiant surge).
  - **24 Load-Time Articulated 3-Frame Keyframe Combat Units**: Every remaining combat unit across Act 1 (`calico_bomber`, `siamese_sniper`, `baron_cracked_barge`), Act 2 (`spider_skitter`, `spider_weaver`, `spider_fang`), Act 3 (`magma_lynx`, `magma_tortie`, `magma_caracal`), Act 4 (`hell_imp`, `hell_gargoyle`, `hell_warlock`), Endless Dark (`void_sphynx`, `void_maine_coon`, `void_tuxedo`, `eldritch_mawcat`, `eldritch_ocular`, `void_mite`, `void_locust`, `boss_nyx_void`, `boss_nyx_ascendant`), and Eternal Light (`light_seraph_ragdoll`, `light_bastion_shorthair`, `light_oracle_birman`) runs state-driven 3-frame articulated animations (`wing_dive`, `mage_cast`, `shield_brace`, `swarm_buzz`, `barge_swell`, `bomber_bay`, `sniper_aim`, `spider_loom`, `nyx_wings`).
- **Remaining Pipeline Optimization (Optional · Queued)**:
  - Migrate runtime `#00FF00` JPEG chroma-keying across legacy `.jpg` assets to pre-keyed lossless/WebP transparent PNGs to eliminate startup CPU keying and thin-edge JPEG ringing.

---

## 2. Campaign Progression & Loot Signposting

### Campaign Grinding & Targeted Farming Signposting *(Shipped — 2026-12-03)*
- **Status**: Shipped `src/game/farmingAdvisor.ts` with plain-language targeted farming signposting on both the post-defeat `EndModal` (with 1-click farm launch) and `CampaignMap` (when returning after a defeat or inspecting an uncleared Boss behind the Act curve).

### Player Guidance — Build-Adjustment Nudges & Unified Guidance Flag *(Shipped — 2026-12-10 · v1.16.0)*
- **Status**: Shipped persisted `playerGuidanceEnabled` toggle (`useSavedProgress.ts`, `SettingsModal.tsx`) gating both Campaign/Post-Defeat `farmingAdvisor.ts` signposting and Hangar low wave-clear coaching (`evaluateBuildClearGuidance`: triggers at `>= 3` filled slots when `swarmDps < singleTargetDps * 1.15`, paired with Barnaby Mechanic chatter & inline **"Hide Tips"** silence control in `OrdnanceChainBench.tsx`).

---

## 3. Endgame Chase Systems

### Defensive Relics Rework → 1-Slot Keystone Relics & Solar Seals Awakening *(Shipped — 2026-12-10 · v1.16.0)*
- **Status**: Un-tabled exclusively into *The Eternal Light* Twin Endgame (`BOSS_RELIC_DROP_CHANCE = 0` preserved for Acts 1–4 & Endless Dark). Reworked to **`RELIC_SLOT_COUNT = 1`** across **13 timeless Endgame Keystones** (11 reworked build-defining originals + *Solar Astrolabe* & *Cathedral Refractor*) with **Solar Seals** Rank 1–5 Awakening, Rank 3 Secondary Twists, Rank 4 2nd Celestial Imprint + lockable etching, Rank 5 `1.25×` Solar Apex, and Relic Lock/Salvage.

### Playtest & Iterate Twin Endgame Interplay (*The Final Maw* ↔ *The Eternal Light*) *(Queued)*
- **Context**: Shipped the Figure-8 Twin Endgame loop pairing **Solar Signets** (L-10 Apex Solarius entry keys farmed from Maw mobs & bosses), **Eternal → Maw Consumable Catalysts** (`Solar Flare Prism`, `Seraphic Overdrive Core`, `Gilded Siren Incense`), **Crown-gated Maw Refits** (Crowns I–V), **Solarius-exclusive Specialized Weapon Chassis**, and strict **Eternal Light iLvl separation** (no regular gear drops in `L-1..L-9`, `iLvl ≤ 90` cap outside L-10, generous `5–6` item sub-monster-level loot showers on L-10 Apex Solarius).
- **Playtest & Tuning Questions to Iterate On**:
  - **Solar Signet Drop Cadence**: Validate whether `10%` base on M-5 Charybdis (scaling `+1.5%` per 5 depths to `30%` + Taunt tiers + `Signet Resonance` + `Solar Flare Prism`) plus rare mob drops (`0.25%` / `0.85%`) hits the sweet spot of ~2–4 brisk Maw runs per Apex Solarius attempt without feeling stingy on Crown I or trivial on Crown IV–V.
  - **Catalyst Supply & Impact**: Check how frequently `L-1..L-9` minibosses/elites and L-5/L-10 Solarius refill Catalysts, and whether `Seraphic Overdrive Core` (Maw combat power) feels as exciting to slot as `Solar Flare Prism` (Signet/Shard drop rate) both pre- and post-Crown II `Dual Catalyst Manifold`.
  - **Crown I L-10 Progression Wall**: Playtest entering Crown I L-10 (`Lv 100`) with `iLvl 90` gear + M-10 Maw Refits + Awakening Rank 1–2 Keystone Relics to ensure Maw upgrades carry the power curve cleanly without regular Eternal Light stages dropping gear.
  - **Apex Solarius Loot Shower & Exclusive Chassis Feel**: Verify the `5–6` item (`+1` with Crown V `Apex Tribute Conduit`) sub-monster-level loot shower (`95–99` through `135–139`) and `pendingBlueprintPriority` guarantee feel properly celebratory for spending a Solar Signet.
  - **Cross-Mode "New Maw Unlocks" Signaling**: Confirm `Final Maw · N New`, `Refit Ledger · N New`, `NEW UNLOCK` badges, and the L-10 Victory Debrief callout reliably draw players back to the Altar after each Crown defeat without becoming visual noise.

### Legendary (`mythic`) Tier Rework *(Tabled — Deferred to Session 12C+)*
- **Current Status**: Tabled (zero drop weight in `progression.ts`; Sky Warden is the current Bounty-exclusive ceiling; save schema preserved). Target home: **Session 12+**.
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

### Item Locking (Salvage Protection) *(Shipped — v1.11.1)*
- **Status**: Shipped `locked?: boolean` persistence across Weapons, Ordnance Modules, and Power Cubes with brass padlock toggles in Hangar, Defense Bay, and Bazaar Quick Salvage, blocking both individual and bulk salvage while locked.

### Per-Weapon Loadout Memory *(Shipped — v1.11.1)*
- **Status**: Shipped `weaponLoadouts` persistence (`weaponId -> slotIndex -> moduleId`) on `CampaignSaveState` with preview/switch parity in Hangar so switching between chassis with different slot counts or locked-slot arrangements cleanly restores remembered modules on return.

### Locked Innate Slot Removal (Rivet-Breaker Torch) *(Shipped — v1.10.0; Rebalance → Session 10)*
- **Status**: Shipped as `remove_locked_mod` Craft Orb. Session 10 raises its drop weight to match `lock_upgrade_mod` and moves all Craft Orbs into a dedicated Crafting Workbench UI alongside Defense Cube crafting.

---

## 6. Enemy Variants & Tier-2 Upgrades

### Tier-2 Mob Upgrade — Faster Cathedral Chain Hook (`hell_gargoyle`) *(Shipped — The Endless Dark)*
- **Status**: Shipped in *The Endless Dark* (Depth 15+ fixed Tier-2 guest packs): T2 Iron-Maw Gargoyles fire faster hooks with a tighter telegraph window and snappier reel-in while keeping base Act 4 hooks approachable.

### Bespoke Tier-2 Void-Corrupted Silhouette Redraws *(Wave 1 Shipped · Remaining 3 T2 Bosses → Session 11)*
- **Shipped**: Eliminated the uniform purple corona glow across all T2 units in favor of sleek opposing tarnished-gold astrolabe arcs and an Eclipse Obsidian & Kintsugi Gold palette that preserves original breed markings (`sprites.ts`, `entitiesRenderer.ts`). Shipped bespoke hand-painted gouache T2 redraws (`t2Src`) for **Eclipse Baron Dreadnought** (`boss_zeppelin`), **Eclipse Tabby Scout** (`tabby_scout`), **Eclipse Skitter-Cat** (`spider_skitter`), and **Eclipse Iron-Maw Gargoyle** (`hell_gargoyle`).
- **Remaining Scope**: Paint bespoke Eclipse gouache redraws for the remaining 3 T2 Act Bosses (`boss_arachne`, `boss_ignis`, `boss_purrdition`) in Session 11, with secondary T2 guest mob packs as opportunistic follow-up.

### Genuine Swarm Enemy Type *(Elevated → Session 11 · Deep Endless Dark)*
- **Goal**: Introduce true low-HP, high-headcount swarm formations (10–16 fragile void drones/mites) in Deep Endless Dark (Depth 21+) that explicitly pressure pure single-target weapon chains and reward Piercing, AoE, Fork, Chain Lightning, and Sweep setups.
- **Movement Patterns**: Explore wrap-around cross-screen formations and/or fast curved flank-chasing melee swarms entering from random/side edges.
- **Proc-Runaway Guardrail**: Swarm units MUST carry a reduced **trigger proc coefficient** (`~0.25–0.35×` chance or internal cooldown per cast) on `On-Hit`, `On-Crit`, and `On-Kill` triggers so dense packs do not explode bullet counts into Overcharge saturation or trivialize clear speed via cascade chains.

---

## 7. Endless Dark Visual Evolution & Post-Endgame *(Session 11–12+)*

### Progressive Boss Mutation Art (`boss_nyx_void` Forms I–V) *(Elevated → Session 11)*
- **Goal**: Pair Session 11's Arch-Baroness Nyx mechanical overhaul (flank-threatening lasers, safe-zone choreography, brief invulnerable phase setpieces) with distinct visual mutations across Forms I–V (D-10, D-20, D-30, D-40, D-50).

### Progressive Endless Dark Background Assets *(Shipped — 2026-12-10)*
- **Status**: Shipped dedicated border-free Stratum I Outer Rim arena art (`arena_space_stratum1_outer_rim_1796911243631.jpg`), tighter full-bleed `1.11×–1.13×` crop trimming `map_space_stratum2_echoes` edges on the Descent Map, and smooth continuous cross-stratum progression blends across Bands 2, 4, and 6 (`endlessDarkBackdrop.ts`, `descentMapLayout.ts`).

### Post-Endless Dark: *The Final Maw* *(Shipped — Session 12A · v1.15.0)* & *The Eternal Light* *(Queued — Session 12B)*
- **Shipped in Session 12A (*The Final Maw*)**:
  - **Locked-In Loop (Boss-Only Chase Drops + Currency Waves)**: Regular Maw depths (`M-1..4, M-6..9…`) run brisk 2-wave Abyssal Shard harvests with zero gear clutter and depth-scaling Shard rewards, while every 5th depth (`M-5, M-10, M-15…`) pits Barnaby against solo apex boss **Leviathan-Cat Charybdis** (`boss_maw_leviathan`) for Boss-Only Chase Drops (unlocked Specialized Weapon Chassis, Sky Warden modules/cubes, Craft Orb caches, and heavy Shard troves).
  - **4-Track Abyssal Refit Ledger**: Finite, exponentially priced stat ranks paired with structural milestone unlocks — purchasable **Abyssal Drop-Winch** deeper starts (`M-6/11/16/21`), live **`3×4` (`M-5`) & `4×4` (`M-15`) Defense Bulkhead** expansions, **Calibration Lag Dampener**, **Bounty Blueprint Dispatch**, **4 Specialized Chassis Blueprints**, and the **Celestial Compass** gate unlocked after the **Depth 10 Void Inversion**.
  - **9-Slot Standard Cap, 4 Beam-Search-Calibrated Specialized Chassis & Strict Max-1 Socket Punch**: Capped standard chassis at 9 slots, locked Socket Punch to 1 per weapon (`socketPunched`), and shipped `compact_powerhouse` (5-slot), `thermal_igniter` (9-slot), `blast_broadhead` (9-slot), and `heavy_ten_bore` (10-slot) calibrated to `0.85×–1.02×` of Standard 9-Slot peak (`51/51 balance PASS`).
- **Queued for Session 12B (*The Eternal Light*)**:
  - Build the radiant celestial `Area Lv 91+` stage ladder unlocked via Depth 10 Void Inversion + *Celestial Compass*, explicitly balanced around Maw Refits, the `4×4` Defense Bulkhead, and Specialized Weapon Chassis.
  - Un-table **1-Slot Build-Defining Keystone Relics** & **Mechanical Legendaries (`mythic`)** (§3) as Eternal Light / deep Charybdis chase drops.

---

## 8. Endgame Bounties, Sky Warden Tier & Rare Craft Orbs *(Shipped — v1.10.0)*

### Epic Item Tier — *Sky Warden* (`warden`) *(Shipped)*
- **Status**: Shipped above Ace-Grade (`1.44×` base multiplier, emerald-and-brass badge/glow, extra rolled affix & higher locked-slot quality, protected from bulk salvage). Drops rarely across Endless Dark (`Area Lv 41+`) with slightly elevated odds inside Bounty Contracts.

### Endgame Bounties Loop, Endless Dark Warrants & Bazaar Sink *(Shipped)*
- **Spawning & Economy**: Sealed Bounty Warrants are purchased exclusively from the **Gilded Baron Bazaar** during **The Endless Dark** runs (`Area Lv 41+`) to sink Brass Scrip (no enemy combat drops). Each purchased Warrant auto-stamps a glowing Bounty Contract onto a random previously cleared stage across Acts 1–4 or Endless Dark (`MAX_ACTIVE_BOUNTIES = 3`), paired with a **"Bounty (N)"** quick-jump cycler on the Descent Map.
- **High-Stakes Rules & Minimal Briefing**: Bounty-marked stages lock out normal farming on that node until attempted once (clearing, dying, or retreating consumes the contract). Launch Bar & tooltips stay minimal (`Locked Loadout · Escrow Loot · One Attempt` — mutators are revealed in flight rather than dumped up front). All Bounty drops are held in **Escrow** until stage clear.
- **Permanent Mutators & Dynamic Scaling**: Each Bounty carries 1 permanent run-long mutator (`Flak Barrage`, `Ace Squadron`, `360° Swarm`, `Crosswind Squall`, `Overcharged Munitions`, `Volatile Elites`, or `Ironclad Plating` — 100% armored hostiles). Dynamic scaling pushes top `iLvl` decently beyond the player's current Endless Dark frontier for S/A/B-tier builds (`+4..+6` normal / `+7..+9` chase, capped at 96) while stepping enemy levels and `iLvl` caps down cleanly for C/D-tier builds.

### Rare Craft Orbs & Scripted First-Orb Briefing *(Shipped)*
1. **Socket Punch (`add_socket`)** — Punch +1 open socket onto any weapon chassis below max slots.
2. **Rivet-Breaker (`remove_locked_mod`)** — Strip an innate locked module from a weapon slot into an open slot.
3. **Temper Forge (`upgrade_mod`)** — Upgrade a module's `iLvl` (+3) or bump its rarity up to Sky Warden.
4. **Re-Calibrator (`reroll_mod`)** — Reroll a module's stat rolls and bonus affixes cleanly.
5. **Brass-Lock (`lock_upgrade_mod`)** — Permanently rivet an open-slot module into the equipped chassis while granting a major +4 `iLvl` / rarity upgrade.
- **Drop Cadence & Tutorial**: Tight, rare clear-bonus Orb odds (`16%` Standard / `28%` Double Boss / `45%` Baron Ambush; no guaranteed standard Orb). First-ever Bounty clear awards 1 scripted **Temper Forge** and opens a dismissible Hangar Craft Orb Briefing tutorial.

### Double Boss & Gilded Baron Ambush Bounties *(Shipped)*
- **Double Boss Bounty**: Twin scaled bosses (`0.72×` HP each) fight simultaneously in the finale with twin HUD boss bars and 2× boss drops.
- **Gilded Baron Ambush Bounty**: Escalating trigger chance (`25% → 45% → 65% → 85% → 100%`) after cracking 3+ Gilded Baron barges once Endless Dark is unlocked. The invulnerable Baron continuously hovers across the top arena flinging gold coins throughout pre-finale waves, culminating in the 3-phase money-themed boss **Grand Sovereign Bullion** (`boss_vault_king`).

---

## 9. Enemy Roster Mechanic Differentiation Workshop *(Queued — Audit Revised Dec 2026)*

- **Problem Statement**: Prior `mob-audit` Jaccard similarity combined movement, bullet speed, and attack tags into a single flat set, which hid heavy reuse of the **"projectile splits into `N` fragments" (`split_orb`)** mechanic across **4 T1 normal mobs** (`calico_bomber`, `spider_fang`, `magma_tortie`, `void_maine_coon`) plus **T2/Miniboss escalations** (`spider_weaver` T2, `boss_arachne` T2, `eldritch_mawcat` Miniboss). Spawning 5 fragments instead of 3 (or 6 instead of 4) is **NOT** a distinct mechanic and creates visual/dodge monotony across Acts.
- **Revised Audit Visibility**: `scripts/mobAudit.ts` and `ENEMY_ROSTER_AUDIT.md` now enforce the **Split-Bullet Family Rule** so attack-only overlap is surfaced transparently without premature mob rewrites.
- **Workshop — Candidate Non-Splitting Mob Mechanics (To Replace Redundant Splitters)**:
  1. **Delayed Tripwire / Laser Lattice**: Mob fires two anchor pylons that link with a telegraphed beam after `0.7s`, carving the arena cleanly rather than adding loose bullet clutter.
  2. **Ricochet Wall-Saws**: Heavy discs/blades fired at shallow angles that visibly bounce once off left/right screen edges with a crisp wall-glint telegraph.
  3. **Velocity-Ramping Boomerangs / Arcing Sickles**: Projectiles that brake mid-lane, glint, and whip back on a shallow curve (rewarding vertical depth awareness rather than radial bursts).
  4. **Tethered Dual-Mob Conduit**: Two elites or squadmates briefly spark a volatile lane between them when flying in formation, rewarding focus-firing one to snap the beam.
  5. **Expanding Pulse-Ring Mines**: Floating mines that pulse a single crisp hollow ring (walk-throughable only via the ring's notched gap) instead of dumping 6 stray bullets.
  6. **Orbiting Shield-Bearer / Turret Escort**: Heavy unit carrying rotating brass shield plates that block frontal shots from one quadrant, forcing flanking angles or piercing/AoE ordnance.
- **Differentiation Levers Even Within Shared Attack Families**:
  - **Trigger Condition**: Proximity detonation vs. timed distance vs. wall-impact vs. player-axis crossing (e.g., splitting *only* when crossing the player's horizontal band).
  - **Fragment Geometry & Speed Profile**: Straight perpendicular scissors (`+`/`×` lanes), slow drifting curtains, or accelerating darts after a `0.4s` pause — never just `N` uniform radial orbs.
  - **Arena Interaction**: Leaving a brief elemental hazard, push/pull impulse, or telegraphed safe corridor rather than raw bullet count inflation.

---

## 10. Hangar, Armory & Crafting Stylized UX Revamp *(Shipped — Dec 2026)*

- **Shipped Core Overhaul**:
  - **Painted 1930s Dieselpunk Workshop & Tactile Button System**: Replaced generic dark-slate panels with painted gouache workshop environments (`hangar_workshop_backdrop_*`, `hangar_plane_mount_*`, `hangar_defense_bulkhead_*`, `hangar_forge_anvil_*`, `hangar_crate_wood_texture_*`) and beveled riveted brass/steel/crimson/arcane tactile game buttons (`.wh-btn-*`) across the Hangar, Campaign Map, Launch Bar, and Settings modal.
  - **Ordnance Hangar Layout**: Armory **Weapon Shelves** mounted overhead (`WeaponChassisRack.tsx`), **recessed round machined brass module sockets** rendered directly over Barnaby's painted biplane nose-cannon mount with directional brass feed conduits & subtle idle engine vibration (`OrdnanceChainBench.tsx`), and riveted wooden **Cargo Hold Crates** below (`OrdnanceCargoPanel.tsx`).
  - **Barnaby Mechanic Presence**: Added `BarnabyMechanicCorner.tsx` featuring a painted wrench-wielding Barnaby portrait (`hangar_barnaby_mechanic_*`) with live reactive workshop banter on equips, slotting, defense synergies, forging, salvage, and pokes.
  - **Armory (Defense Bay) & Forge Workbench**: Framed the `3×3` (and future `4×4`) Power Cube matrix inside a painted armored fuselage bulkhead cutaway (`PowerCubeMatrix.tsx`) with matching wooden supply crates (`DefenseCargoPanel.tsx`), and upgraded the Forge preview bench with a painted coal-hearth & brass anvil stage (`ForgeWorkbench.tsx`).
  - **Settings Menu Relocation**: Removed all settings controls from the Hangar and consolidated Audio, Visual Clarity, Controls, Tutorials/Reset, and all Dev/Sandbox/Telemetry tools into a dedicated **Settings** modal (`SettingsModal.tsx`) accessible directly from the Campaign Map.
- **Stretch Polish *(Shipped — 2026-12-10)***:
  - Wired all 4 bespoke painted Maw Specialized Chassis plates (`maw_chassis_{pocket_howitzer,thermal_igniter,blast_broadhead,ten_bore}_*`) across the Armory shelf and class-adaptive Ordnance Bench mount (`hangarAssets.ts`, `OrdnanceChainBench.tsx`).
  - Shipped 3 reactive Barnaby mechanic portraits (`default`, `spark-goggles` on Forge strikes, `proud grin` on equips/synergies/awakening) in `BarnabyMechanicCorner.tsx` and compositor-only hammer impact/spark burst particles (`ForgeSparkBurst.tsx`) on both the Brass Anvil and Keystone Relic Forge.
  - Unified Title Screen & Flight Paused buttons with `.wh-btn-brass`/`.wh-btn-steel`/`.wh-btn-crimson` and layered a vintage painted Cockpit Clipboard backdrop (`ui_cockpit_clipboard_backdrop_1796911248774.jpg`) under high-contrast scrims in `SettingsModal.tsx` and `EndModal.tsx`.

---

## 11. New Ordnance Module Categories *(Workshopped — Dec 2026)*

### New Ordnance Module Categories to Explore
Candidate structural categories beyond the current 4 kinds (`Projectile`, `Modifier`, `Multicast`, `Trigger`) that preserve the left-to-right linear ordnance chain:

1. **Flow / Manifold Modules (Chain-Routing & Cadence Control)**
   - **Reasoning**: Currently, every chain executes strictly top-to-bottom in uniform alternating Cast Blocks. Flow modules let players shape *how* blocks alternate, split, or charge without adding a 2D node graph.
   - **Candidate Options**:
     - *Dual-Feed Linker*: Fires the adjacent projectile block simultaneously with the primary block at a shared cadence penalty (making side-by-side 2-projectile builds genuinely viable without Triggers).
     - *Clockwork Cam*: Every Nth volley (e.g., 3rd cast) fires the downstream burst block while normal volleys stay lean and fast.
     - *Split Manifold*: Routes upstream modifiers into *both* of the next two projectile blocks (at a mild efficiency tax) instead of only the first.
     - *Overcharge Condenser*: Deliberately trades raw fire rate for pre-compressed Overcharge-tier super-shots with clean screen readability.

2. **Formation / Mount Modules (Spatial Geometry & Firing Origin)**
   - **Reasoning**: Current Multicast (`Twin`, `Tri-Fan`, `6-Way Nova`) only fans outward from the nose cone. Formation modules shift *where* and *when* rounds leave the biplane, opening flanking angles and staggered volleys.
   - **Candidate Options**:
     - *3-Round Ripple*: Fires shots sequentially in a tight `0.06s` burst rather than simultaneously, turning single-lane shots into sweeping tracking streams.
     - *Wingtip Pods*: Shifts projectile spawns outward to Barnaby's left/right wingtips (`±34px`) firing parallel lanes or slight converging crossfire.
     - *Tail-Gunner / Broadside Mount*: Fires a secondary defense volley rearward or laterally to cover flanks during `360° Swarm` and wrap-around waves.

3. **Reactive / Pilot Triggers *(Provisional — High Balance Risk)***
   - **Reasoning & Provisional Caveat**: Triggers fired by pilot actions rather than projectile hits (`On Armor Break`, `On Graze`, `On Evade / Shield-Hit`) could bridge the Defense Bay and Ordnance Bench. **However, this category is explicitly provisional**: in an offense-paced shmup, pilots would almost never sacrifice a weapon socket for a reactive trigger over always-on projectile triggers (`On-Hit`, `On-Crit`, `Pulse Relay`) unless its damage/payload scaling were tuned crazily high — which in turn risks swinging into feast-or-famine cheese or encouraging intentional tanking. Evaluate carefully before prototyping (possibly better as a Keystone Relic or Chassis Innate rather than a standard weapon socket).
   - **Candidate Options**:
     - *On Armor Break*: Unloads a linked finisher burst whenever Barnaby shatters an enemy's Armor Plating.
     - *On Graze*: Charges a counter-volley when enemy bullets pass near Barnaby's core hitbox.
     - *On Evade / Shield-Hit*: Releases a defensive shockwave or counter-barrage when Evasion dodges a shot or Energy Shield absorbs impact.

4. **Breech / Chassis-Wide Tuners (Global Chain Modifiers)**
   - **Reasoning**: Today, every modifier affects only the *next* projectile block to its right (though `chainCompiler.ts` already supports `applyDirection: 'backward'`). Chassis-wide or reverse-direction tuners reward clever slot ordering and multi-block weapons without forcing duplicate modifier copies.
   - **Candidate Options**:
     - *Crossfire Governor*: Applies a smaller global bonus (e.g., `+14%` Fire Rate / Crit) across *all* Cast Blocks on the weapon rather than only one block.
     - *Retro-Link (Backward Modifier)*: Modifies the projectile block *behind* it in the chain (leveraging existing `applyDirection: 'backward'`), opening rich spatial puzzles around Locked Weapon Slots.

---

## 10. Defense Bay & Pillar Tuning

### Pure / Heavy Evasion Competitiveness Pass *(Queued)*
- **Context**: In `v1.16.0`, `4–5 EVA` hybrid grids (`Hull + Eva`, `Shield + Eva`) are competitive, but heavy/pure Evasion investments (`6+` EVA cubes, and the `Evasion Ghostwing` benchmark) remain pool-starved on `100` base Hull and vulnerable to single heavy spikes, while static EHP in `defenseCompiler.ts` does not credit Evasion's real ES-recharge-uptime benefit (evaded hits do not reset `esRechargeDelay`).
- **Guardrail**: Avoid simply inflating flat `baseEvasion` further, as that buffs `Shield + Evasion` and 2-EVA `Balanced` grids disproportionately (since Evasion protects ES while Armor does not).
- **Candidate Levers to Explore**:
  - Add a modest **flat Hull** or **one-shot glancing-blow / dodge-window** payoff on heavy Evasion synergies (`drafting_pair`, `wingtip_slipstream`) or multi-EVA adjacency thresholds so `5–6+` EVA grids gain spike safety without buffing 2-EVA `Balanced` grids.
  - Model Evasion's ES-recharge-uptime multiplier in `estimateEffectivePools` (`defenseCompiler.ts`) so internal EHP reporting reflects real combat sustain.
  - Revisit `ghostwing_gyro`'s `-50% ES` conversion penalty when Keystone Relics are un-tabled in Session 12B.

---

## 11. Narrative, Story & Voice Revamp *(Queued)*

### Story Revamp & Narrative Surfaces Beyond Radio Chatter *(Queued)*
- **Reasoning**:
  - Current writing in `src/game/radioChatter.ts` carries noticeable LLM-cadence tells (dense em-dash banter, pun fatigue, and self-aware meta-lampshading like `DEPTH_15_T2_DEBUT_SCRIPT`), while forcing almost all worldbuilding through transient mid-sortie radio popups that players either ignore while dodging or find noisy.
- **Planned Scope**:
  - **Voice & Dialogue Pass**: Rewrite Act intros, boss intros/defeats, and Gilded Baron Bazaar lines to be crisper, dryer, and character-specific (distinct voices for Barnaby, Baron von Whiskers, Arachne, Ignis, Purr-dition, Nyx, Charybdis, and Solarius) with minimal combat chatter during active fights.
  - **Extend Narrative Beyond Radio Chatter**:
    - **Act Transition / Briefing Cards**: Short illustrated vintage air-mail / flight-log cards when first entering a new Act or Endgame realm (giving story beats room to breathe outside bullet-hell combat).
    - **Pilot's Logbook / Field Dossier**: Optional browsable Hangar or Campaign Map log that unlocks short character notes, boss dossiers, and world-state entries as milestones are cleared.
    - **Hangar & Bazaar Character Beats**: Grounded, low-frequency story reactions in safe hub spaces (Barnaby's workshop notes, Gilded Baron rumors) rather than relying purely on combat radio overlays.

---

## 12. Engineering & Maintainability Tech Debt *(Audited — Dec 2026)*

> **Completed in Initial Refactor Pass**: CI typecheck/test/audit gates & lockfile standardization (`.github/workflows/deploy.yml`, `package.json`), unused/debug asset pruning (`public/assets/aistudio/`, 27 unreferenced images), Vitest unit-test suite (`src/game/__tests__/`), unified `HAZARD_REGISTRY` (`src/game/engine/hazardRegistry.ts`), versioned save migration pipeline (`src/game/persistence/`), `SettingsContext` (`src/contexts/SettingsContext.tsx`), unified bullet defaults + fuse-behavior registry + deduplicated trigger helpers (`engineState.ts`, `ordnanceCombat.ts`), pure `bountyRewards.ts` resolver, and `CampaignSaveState` `useReducer` consolidation in `useSortieLoadout.ts`.

Remaining structural, UI, and tooling tech-debt items tracked for future passes:

### Engine & Simulation Extendability
- **Move per-boss & enemy special cases into `ENEMY_ARCHETYPES`** *(High Value / Medium Effort)*:
  - Currently ~125 `.kind === '...'` checks are scattered across `engine.ts`, `ordnanceCombat.ts`, `hazardsSystem.ts`, `entitiesRenderer.ts`, and `lootSystem.ts` (e.g., `resolveBossDisplayName` 8-branch chain, inline boss damage multipliers for `boss_maw_leviathan` / `boss_nyx_void`), causing a new boss to touch 13–14 files.
  - Extend `EnemyArchetypeHandler` (`src/game/enemyRegistry.ts`) with optional `displayName`, `damageTakenMult`, `onWaveSetup`, `spriteKey`, and `lootTable` hooks.
- **Complete `PlayerBullet` discriminated payload & full `BulletBehavior` lifecycle** *(High Value / High Effort)*:
  - Follow up on the fuse-behavior registry by moving weapon-specific flat fields on `PlayerBullet` (127 fields) into a typed per-behavior `payload` and extending the registry to cover `onTick`, `onHit`, `onExpire`, and `render` (splitting the 489-line `renderPlayerBullets`).
- **Seedable RNG (`world.rng`) & named combat constants** *(Medium Value / Low-Medium Effort)*:
  - Replace ~150 scattered `Math.random()` calls across `ordnanceCombat.ts`, `engine.ts`, `hazardsSystem.ts`, and `lootSystem.ts` with an injectable `world.rng` (e.g., `mulberry32`) for deterministic regression tests and reproducible playtest runs. Pull inline combat tuning numbers and hex color literals into per-system `TUNING`/`PALETTE` constants.
- **Decompose `WinghoundEngine` (`engine.ts`) & `createInitialWorldState` (`engineState.ts`)** *(Medium Value / Medium Effort)*:
  - Extract `waveDirector.ts` (`setupWave`, 354 LOC), `deathRewards.ts` (`handleEnemyDeath`, 272 LOC), and a pure `hudSnapshot.ts` (`emitHudSnapshot`, 166 LOC) so `engine.ts` stays a thin loop/lifecycle shell. Split `createInitialWorldState` (556 LOC) into sub-factories (`createPlayer`, `createBulletPool`, `createHazardState`, `createBountyState`).

### React UI & Hooks Cleanup
- **Slice `useSortieLoadout.ts` actions & split `useWinghoundEngine.ts` effects** *(Medium Value / Medium Effort)*:
  - Build on the unified `CampaignSaveState` reducer by extracting domain action modules (`inventory`, `forge`, `bounties`, `endgame`, `devCheats`). Split `useWinghoundEngine.ts` keyboard and music effects into small focused hooks (`useGameHotkeys`, `useAdaptiveMusic`) and fix the suppressed `exhaustive-deps` on the engine-mount effect.
- **Decompose oversized UI components** *(Medium Value / Medium Effort)*:
  - `DescentMapCanvas.tsx` (2,108 LOC): extract shared `ActChart`, `EndlessDarkStratum`, `StageWaypoint`, `StageStartButton`, and `MapTooltip` components to eliminate duplication between Acts 1–4 and Endless Dark.
  - `ForgeWorkbench.tsx` (1,733 LOC): split into `OrbPicker`, `TargetPicker`, and `ForgePreview`.
  - Extract a shared `<ModalShell>` + `useEscapeKey` hook (currently duplicated across 6 modals with inconsistent `z-30`/`z-40` layers).
  - Extract a declarative `useTutorials` registry hook to pull the 6 tutorial effects out of `App.tsx`, add a `DevToolsContext` for remaining dev/telemetry props on `CampaignMap`/`SettingsModal`, replace the 4 near-identical `handleDevFight*` callbacks with a shared `launchSandboxBoss` helper, and move `getLoadoutTelemetryMeta` into `src/game/telemetry.ts`.

### Tooling, Assets & Repo Hygiene
- **Tighten TypeScript & wire ESLint** *(Medium Value / Medium Effort)*:
  - Enable `strict: true` in `tsconfig.json` (splitting browser app vs `scripts/` configs) and configure ESLint with `typescript-eslint` + `eslint-plugin-react-hooks`, wiring it into `npm run lint` and CI.
- **Replace Vite copy-all asset plugin & timestamped filenames** *(Medium Value / Medium Effort)*:
  - Migrate `'./src/assets/images/...'` string paths (e.g., `sprites.ts`, `hangarAssets.ts`) to standard Vite static asset imports (or stable filenames in `public/`) so assets are content-hashed, tree-shaken, and free of AI Studio timestamp suffixes.
- **Organize docs, audit scripts & Firestore rules test** *(Low-Medium Value / Low-Medium Effort)*:
  - Move root markdown docs (`DESIGN_BIBLE.md`, `BALANCE_REPORT.md`, `ENEMY_ROSTER_AUDIT.md`, `ROADMAP.md`, `ENDGAME_WORKSHOP.md`, `security_spec.md`) under `docs/` alongside `docs/decisions/` and add a concise root `README.md`.
  - Factor shared CLI/reporting helpers out of `scripts/balance.ts` (5,601 LOC) and `scripts/playtest.ts` (3,927 LOC) into `scripts/lib/`.
  - Wire `firestore.rules.test.ts` to run against the Firebase Emulator Suite via an npm script.

---

## 13. Deep Final Maw & Endgame Bounty Expansion *(Workshopped — Dec 2026)*

Planned gameplay variety pass for deeper *Final Maw* legs (`M-11+`) and *Endless Dark Bounties* (arena geometry, new variants, and interactive mutators).

### Deep Final Maw (`M-11+`)
- **Dedicated Maw Events (1 per 5-floor leg, `M-11+`)**:
  - *Siren Beacon / Trench Relay*: Optional drifting relay on a non-boss floor; flying near it awakens a bonus elite ambush / 3rd frenzy wave for bonus Shards + Craft Orb/Warden odds, while ignoring it clears safely at baseline.
  - *Blackout Trench / Sonar Pulse (`M-21+`)*: Dims outer airspace while Barnaby's nose-lamp and periodic teal sonar pulses illuminate enemy silhouettes (keeping enemy projectiles bright/emissive for fair readability).
  - *Vortex Drift / Undertow*: Off-center whirlpool gently curves Barnaby and slow projectiles around a focal point.
- **Post-Charybdis "Abyssal Bargains" (Run-Only Stacking Depth Pacts)**:
  - Upgrade the post-Charybdis *Cash Out vs. Descend* decision with a pick-1-of-2/3 stacking pact for the next 5-floor leg.
  - **Economy Guardrail**: Keep Shard bonus multipliers modest (e.g., **`+15%–20%` Shards** rather than `+40%`) so stacking pacts do not blow out the exponential `1.16×/depth` Shard curve.
  - Candidate pacts: *Crushing Depth* (narrower arena bounds for `+15%–20%` Shards), *Predator Scent* (Void-Touched elite pairs for +1 guaranteed Orb on next Charybdis kill), *Overclocked Lanterns* (extra Charybdis Lantern Ring-Gate for elevated Specialized Chassis / Relic odds).
- **Cumulative Depth-Tiered Charybdis Mutations (`M-15`, `M-25`, `M-35+`)**:
  - Unlock into a **cumulative pool / rotating mix** so earlier mutations stay active and continue appearing at deeper depths instead of being replaced:
    - `M-15+` *Trench Undertow*: Lateral Maw Jaw-Snap rails alternate horizontal and vertical.
    - `M-25+` *Abyssal Twin-Lure*: Lantern Ring-Gates slowly rotate their 42° safe notch during the telegraph.
    - `M-35+` *Echo Leviathan*: At 50% HP, a brief phantom silhouette mirrors a Jaw-Snap or Tidal Fan before re-merging.
- **Specialized Guest "Sunken Apex" Hijacks (`M-20+`)**:
  - ~20% chance on deep boss floors (or mid-leg cache ambushes) for a Maw-drowned Echo of Nyx or an Act Boss to hijack the encounter.
  - **Design Requirement**: Every Sunken Apex guest must be a specialized abyssal variant featuring **at least 1 bespoke Maw-themed custom move** (never a plain stat-scaled repeat).

### Endgame Bounties — Map Size, Variants & Interactive Events
- **Arena Geometry / Playable Map Size Modifiers**:
  - *Canyon Corridor (The Pinch)*: Storm walls / cliffs narrow left & right bounds (`~720×720` vertical arcade strip), amplifying tight weaving and wall-bounce/ricochet ordnance.
  - *Low Ceiling / Trench Run*: Top or bottom ~25% sealed off into a wide shallow corridor.
  - *Shrinking Eye of the Storm*: Moving circular safe pocket that slowly tightens and drifts across waves/finale.
  - *High-Altitude Theater*: Zoomed-out camera (`~1.25×` world view) for large Swarm / Convoy engagements.
- **New Bounty Variants** (beyond `Standard` & `Twin-Crown Double Boss`):
  - *Ironclad Convoy / Intercept*: Armored cargo zeppelin / linked barges with destructible loot pods + fighter escorts.
  - *Tri-Ace Warrant (Boss Rush)*: 3 back-to-back scaled Miniboss / T2 Boss fights (skipping trash waves) with elevated Orb/Warden odds.
  - *Hunted / Stalker Bounty*: Roaming unkillable Hunter Ace warps in briefly during pre-finale waves before the final showdown.
  - *Black-Market Heist (Double or Nothing)*: Mid-stage Signal Flare gamble allowing pilots to add a 2nd Mutator in exchange for doubling Escrow loot.
- **New Interactive Bounty Mutators / Events**:
  - *Scrap-Magnet / Ricochet Walls*: Arena borders bounce player ricochet projectiles and select enemy heavy shells once.
  - *EMP Squall*: Periodic sweeping lightning front with a copper grounding gap that recharges ES / grants brief Overcharge if threaded cleanly.
  - *Twin-Link Conduits*: Tethered elite pairs linked by a volatile lane until one is destroyed.
  - *Bounty Hunter Rival*: Rival mercenary ace dives in to steal uncollected Escrow crates; shoot down for double spoils.
  - *Overdrive Airspace*: Turbo glass-cannon airspace (+20% movement/fire cadence, +25% damage dealt & taken).

### Balance & Combat Verification Checklist *(Required Per Addition)*
Every item above must pass dedicated balance, stress, and playability testing before shipping:
- [ ] **Siren Beacon / Trench Relay**: Verify opt-in bonus wave Shard & Orb EV stays aligned with the `1.16×/depth` Maw Shard economy and never soft-locks wave clear if ignored.
- [ ] **Blackout Trench / Sonar Pulse**: Verify bullet visibility/contrast across all enemy projectile types and ensure off-screen/dimmed spawns respect fair telegraph windows.
- [ ] **Vortex Drift / Undertow**: Test pull force vs. player thrust and slow/fast projectile trajectories so it never traps low-speed builds or breaks homing/chain behavior.
- [ ] **Abyssal Bargains (Post-Charybdis Pacts)**: Simulate 3–5 stacked bargains across `M-1..M-35` in `scripts/balance.ts` to confirm modest Shard bonuses (`+15%–20%`) don't outpace Drop-Winch progression or trivialize Refit costs, and verify worst-case pact combos remain survivable.
- [ ] **Cumulative Charybdis Mutations (`M-15+`)**: Audit via `scripts/bossAudit.ts` and Boss Sandbox across all combinations of horizontal/vertical Jaw-Snaps, rotating Lantern notches, and Echo mirrors to ensure zero unavoidable overlap or safe-spot exploits.
- [ ] **Sunken Apex Guest Bosses (`M-20+`)**: Audit each guest boss's custom Maw move in `scripts/bossAudit.ts`, verify distinct attack signatures, and check TTK / damage parity against Charybdis at equivalent Maw depths.
- [ ] **Arena Geometry Modifiers (Pinch, Low Ceiling, Eye of the Storm, High-Altitude)**: Verify enemy spawn clamps, boss patrol paths, loot drop bounds, and projectile wall-bounce coordinates adapt cleanly to reduced/expanded bounds without spawning hazards on top of Barnaby or stranding drops outside playable space.
- [ ] **Ironclad Convoy / Intercept Bounty**: Tune pod HP and barge escape speed across D-tier through S+-tier Bounty build scaling so C/B builds can crack pods without S+ builds instagibbing the entire convoy before escorts matter.
- [ ] **Tri-Ace Warrant (Boss Rush Bounty)**: Check sustained EHP / ES recharge pacing between consecutive bosses and verify Orb/Warden EV doesn't completely eclipse Standard or Twin-Crown Bounties.
- [ ] **Hunted / Stalker Bounty**: Verify warp-in telegraph duration and exit timing don't create unfair overlap with heavy wave formations or existing mutators.
- [ ] **Black-Market Heist (Double or Nothing)**: Audit incompatible/deadly 2-mutator combinations (e.g., *Eye of the Storm* + *Flak Barrage* or *Canyon Corridor* + *360° Swarm*) and cap Escrow doubling so Orb/Warden inflation stays controlled.
- [ ] **Scrap-Magnet / Ricochet Walls**: Stress-test 60Hz projectile pool caps with high-multicast/ricochet player builds and ensure bounced enemy heavy shells stay readable and capped to 1 bounce.
- [ ] **EMP Squall**: Tune sweep speed, grounding-gap width, and jam penalty so precision flight reliably threads the gap and ES-recharge/Overcharge reward feels worth taking the risk.
- [ ] **Twin-Link Conduits**: Verify tether beam spawn delay/telegraph, break-on-kill cleanup, and safe spacing when paired with *Ace Squadron* or narrow arena bounds.
- [ ] **Bounty Hunter Rival**: Tune rival flight speed, HP, and steal radius across build tiers so players have a fair intercept window without feeling forced to suicide into bullet curtains for crates.
- [ ] **Overdrive Airspace**: Test burst-damage spike lethality against low-Hull / pure-Evasion defense grids in `scripts/balance.ts` so +25% damage taken doesn't create unfair 1-shot cliffs.

### Areas to Iterate & Tune During Playtesting *(Queued)*
- **Crushing Depth × M-25+ Rotating Lanterns**: At 2 stacks of Crushing Depth (`920px` width) combined with rotating Lantern Ring-Gates and vertical Jaw-Snaps, check whether safe-notch escape lanes still feel fair or if lateral inset should ease slightly (`90px → 75px/side`).
- **Blackout Trench Readability (M-21+)**: Tune outer-fog opacity, nose-lamp cone radius, and sonar ping cadence (`3.6s`) so enemies feel tense without causing cheap off-screen hits on busy waves.
- **Sunken Apex Custom Move Pacing (M-20+)**: Verify each guest boss's bespoke Maw move cooldown (`~5.8–7.6s`) doesn't overlap awkwardly with their base signature attacks (especially Trench-Mother Arachne's vortex + web slow or Hydrothermal Ignis's crossed Jaw-Snaps + furnace beam).
- **High Altitude (`0.80×` zoom) & Canyon/Low-Ceiling Bounds**: Check projectile legibility on smaller screens at `0.80×` zoom, and verify bosses with wide movement patterns (Ignis, Nyx) stay comfortably framed inside Canyon Corridor and Low Ceiling.
- **EMP Squall & Eye of the Storm Tuning**: Playtest whether the `148px` copper grounding gap and `1.35s` EMP jam feel rewarding/fair, and whether Eye of the Storm's minimum radius (`215px`) gives enough dodging room during finale boss phases.
- **Boss Rush & Heist Economy**: Confirm the 3-round Tri-Ace Warrant HP scaling (`0.55× → 0.65× → 0.80×` with `25%` Hull + full Shield heal between rounds) and doubled Black-Market Heist spoils feel exciting without crowding out standard Bounties.
