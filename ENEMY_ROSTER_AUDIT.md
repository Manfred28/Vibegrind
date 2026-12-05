# Winghound Enemy & Boss Roster Audit

> **Standing Requirement**: Living design, theme-fit, uniqueness, and difficulty evaluation across **every shipped regular mob, utility unit, and boss** in *Winghound*. Whenever a mob or boss is added or reworked, update its row here (and its visual craft grade in `DESIGN_BIBLE.md §4.4`), then run `npm run mob-audit` and `npm run boss-audit` to refresh objective fingerprints.

---

## Grading Rubrics

### Design & Theme Axes (`A`–`D`)
- **Overall Uniqueness (`A`–`D`)**: How unmistakable is this unit's total gameplay identity (movement + silhouette + dodge feel) across the entire roster?
  - `A`: One-of-a-kind signature encounter or mob role with zero near-clones.
  - `B`: Distinct feel with only minor shared building blocks (e.g., shared cruiser chassis with unique hazard).
  - `C`: Noticeable mechanical overlap with another Act's unit (`65–79%` fingerprint similarity or shared core loop).
  - `D`: Near-clone (`>= 80%` mechanical overlap) — **priority refactor candidate**.
- **Asset Fit to Origin Act (`A`–`D`)**: Does the painted sprite silhouette, palette, anatomy, and facing orientation authentically fit its origin Act's theme? *(Technical polish/animation craft is tracked separately in `DESIGN_BIBLE.md §4.4`.)*
- **Attack Pattern Uniqueness (`A`–`D`)**: Is the projectile/hazard geometry distinct from other mobs/bosses, or just a color/speed tweak?
- **Attack Theme Fit to Origin Act (`A`–`D`)**: Do the attack visuals, audio cues, and mechanics reinforce the origin Act's gimmick?

### Difficulty Scale (`D`–`S`, Relative to Origin Act)
- **`D`** — Non-lethal / utility (loot or objective piece; `0%` direct damage).
- **`C`** — Baseline fodder / skirmisher (`~10–24%` presence-normalized stage damage; dangerous in squads).
- **`B`** — Active pressure unit / disruptor (`~24–42%` presence-normalized damage, or lower direct dmg if **Indirect/Zoning**).
- **`A`** — High-priority killer / anchor heavy / miniboss check / early Act boss (`42%+` mob stage share or `34–52%` boss stage share).
- **`S`** — Apex threat — marquee Act climax & Endgame pinnacle bosses (`52%+` boss stage share; primary run-killer).

*Telemetry Corroboration*: All live and playtest runs now emit canonical `ownerKind.channel` keys in `combat.srcBreakdown` and roll up into the **Per-Enemy Threat Rollup** table (`formatPlaytestMarkdownReport`). Update the **Telemetry / Sim** column whenever new live telemetry snapshots or playtest sweeps are reviewed.

---

## 1. Regular Mobs & Utility Units (`16` Auto-Discovered by `npm run mob-audit`)

| Unit (`kind`) | Origin Act | Role & Threat Type | Overall Uniq. | Asset Fit | Attack Uniq. | Attack Theme Fit | Movement & Positioning | Player Dodge Ask | Miniboss / T2 Twist | Closest Cousin / Overlap Risk | Target Diff. | Telemetry / Sim Baseline (`mob-audit`) |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| **Tabby Scout** (`tabby_scout`) | Act 1 | Fodder · Direct | **B** | **A** | **C+** | **A-** | `sine_weave` (mid-upper lanes) | Micro-tap strafe through crossfire | Miniboss alternates 5-orb fan & 8-way radial + cone telegraph; T2 3–4 spread | Baseline Act 1 archetype *(note: twin fork `±0.08` leaves center stand-still gap)* | **C** | Sim **C** (`0/1` Norm, `18/4` Mini) · *Pending live `ownerKind` data* |
| **Calico Bomber** (`calico_bomber`) | Act 1 | Heavy · Direct | **B** | **A** | **C+** | **A** | `cruise` (steady side-to-side) | Read wide yarn-bomb fan & flank | Miniboss 7-yarn lead fan + 8-way anti-orbit ring; T2 center bomb splits ×4 | Moderate overlap (`75%`) with `spider_weaver` (shared cruiser + spread) | **B** | Sim **B** (`6/2` Norm, `12/7` Mini) · *Pending live data* |
| **Siamese Sniper** (`siamese_sniper`) | Act 1 | Specialist · Direct | **B-** | **A** | **C** | **A** | `perch` / relocate (high band) | Cross locked red sightline before snap | Miniboss 5-needle predictive fan; T2 faster `0.42s` lock + 3-needle spread | **HIGH OVERLAP (`100%`)** with `spider_fang` (owns original sniper niche) | **B** | Sim **C** (`6/0` Norm, `10/5` Mini) · *Pending live data* |
| **Skitter-Cat** (`spider_skitter`) | Act 2 | Skirmisher · Direct | **A** | **A** | **A** | **A** | `chase_lunge` + perp sidestep dodge | Bait sightline pounce, sidestep long lunge | Miniboss & T2 chain 2 consecutive lunges + venom trail + 5-orb burst | Unique melee-lunge hunter (zero high overlaps) | **A** | Sim **A** (`9/4` Norm, `13/5` Mini) · *Pending live data* |
| **Crystal-Web Weaver** (`spider_weaver`) | Act 2 | Disruptor · **Indirect/Zoning** | **B+** | **B+** | **B** | **A** | `cruise` (mid-upper lanes) | Stay out of sticky cobweb patches while dodging arcs | Miniboss 8-way rotating crystal ring + aimed venom + wider `94px` webs | Moderate overlap (`75%`) with `calico_bomber` (differentiated by `web_slow`); *raw sprite faces UP (flipped 180° in renderer)* | **B** | Sim **B** (`5/3` Norm, `10/5` Mini) · *Indirect/Zoning* |
| **Gloom-Fang Ambusher** (`spider_fang`) | Act 2 | Specialist · Direct | **D** | **A-** | **D** | **B-** | `perch` / relocate (high band) | Cross locked violet sightline before snap | Miniboss 5-fang fan; T2 3-fang spread *(mirrors `siamese_sniper` almost 1:1)* | **HIGH OVERLAP (`100%`)** with `siamese_sniper` — **Refactor Priority #1** | **B** | Sim **C** (`4/0` Norm, `11/8` Mini) · *Refactor target* |
| **Cinder-Drake Lynx** (`magma_lynx`) | Act 3 | Skirmisher · Direct | **B+** | **A** | **B** | **A** | `sine_weave` + sweeping fire-breath glide | Read cone telegraph, slip around sweeping flame curtain | Miniboss tracking 3-lane fire wall + 10-way anti-orbit ember ring; T2 +1 pulse + shards | Moderate overlap (`75%`) with `magma_caracal` (both multi-pulse flame bursts) | **B** | Sim **C** (`3/0` Norm, `10/3` Mini) · *Pending live data* |
| **Furnace Tortie** (`magma_tortie`) | Act 3 | Heavy · Direct + Zoning | **A-** | **A** | **A-** | **A** | `cruise` (plants claws during nova charge) | Respect 360° nova ring, dodge splitting mortar & lava fissure | Miniboss 14+10 double nova ring, twin splitting mortars + lava fissure; T2 +3 nova spokes | Partial cousin to `void_maine_coon` (splitting orb + ground hazard; differentiated by 360° nova) | **A** | Sim **C** (`3/1` Norm, `6/6` Mini) · *Watch if base speed/cadence feels low* |
| **Pyro-Caracal** (`magma_caracal`) | Act 3 | Specialist · Direct | **B+** | **A** | **B+** | **A** | `perch` / hover-weave | Rhythmic lateral S-curve weaving through twin flame-serpents | Miniboss 5-pulse tracking helix + spine lance; T2 +1 pulse + center lance | Moderate overlap (`75%`) with `magma_lynx` (differentiated by sinusoidal S-curves) | **B** | Sim **C** (`1/1` Norm, `15/6` Mini) · *Pending live data* |
| **Brimstone Shrieker-Imp** (`hell_imp`) | Act 4 | Skirmisher · Direct | **B+** | **A** | **B** | **A** | `blink_flank` + perp sidestep dodge | Watch destination sigil, dodge departure X-cross + arrival snap | Miniboss (*Rakan-hiss*) chains 2 blinks + retaliatory spark-bolts when hit; T2 chains 2 blinks | **HIGH OVERLAP (`80%`)** with `void_sphynx` (owns original blink-ambush niche) | **B** | Sim **B** (`6/1` Norm, `12/6` Mini) · *Pending live data* |
| **Iron-Maw Gargoyle** (`hell_gargoyle`) | Act 4 | Heavy / Displacer · Direct + CC | **A** | **A** | **A** | **A** | `cruise` + hook windup (Miniboss adds cleaver lunge) | Dodge crossing twin-scythes; sidestep lethal chain-hook pull | Miniboss (*The Scratcher*) alternates Claw Hook + 545px/s cleaver charge; Elite & T2 wield hook | Unique displacement brute *(note: base twin-scythe leaves center stand-still gap)* | **A** | Sim **C** (`0/1` Norm, `9/3` Mini) · *Hook CC not captured in pure hit count* |
| **Blood-Sigil Warlock** (`hell_warlock`) | Act 4 | Specialist · Direct + Zoning | **B+** | **B+** | **B** | **A** | `perch` / levitating hover | Evacuate delayed Blood-Sigil circles while dodging braided bolts | Miniboss 3-seal ritual triangle + double bolt braid; Elite/T2 2-seal pair | **HIGH OVERLAP (`80%`)** with `void_tuxedo` (differentiated by `rune_seal`); *upright portrait sprite* | **B** | Sim **B** (`4/2` Norm, `8/6` Mini) · *Pending live data* |
| **Void-Walker Sphynx** (`void_sphynx`) | Endless Dark | Skirmisher · Direct | **D** | **A-** | **D** | **B** | `blink_flank` + perp sidestep dodge | Watch lunar ring, dodge arrival shard fan (departure stars on Elite+) | Miniboss chains 2 phase-slips + 6-star eclipse burst *(near-identical state machine to `hell_imp`)* | **HIGH OVERLAP (`80%`)** with `hell_imp` — **Refactor Priority #2** | **B** | Sim **B** (`5/2` Norm, `9/9` Mini) · *Refactor target* |
| **Abyssal Maine Coon** (`void_maine_coon`) | Endless Dark | Heavy · Direct + **Indirect/Zoning** | **B** | **A** | **B-** | **A-** | `cruise` (heavy brass-collar anchor) | Fight inward Void Gravity Well pull while threading 6-star split rings | Miniboss triple splitting orbs + guaranteed `108` pull gravity well every cycle | Partial cousin to `magma_tortie` (both cruise + split orb + delayed zone; unique inward pull) | **A** | Sim **C** (`4/0` Norm, `13/8` Mini) · *Indirect/Zoning* |
| **Eclipse Tuxedo Duelist** (`void_tuxedo`) | Endless Dark | Specialist · Direct | **D+** | **B+** | **C-** | **B** | `perch` / aristocratic hover | Cross twin sightlines & dodge curving eclipse lances | Miniboss double wave-lance braid + fast center lance *(no unique hazard vs `hell_warlock`)* | **HIGH OVERLAP (`80%`)** with `hell_warlock` (and sightline cousin to `siamese_sniper`) — **Refactor Priority #3**; *upright portrait sprite* | **B** | Sim **C** (`3/0` Norm, `9/6` Mini) · *Refactor target* |
| **Gilded Persian** (`treasure_cat`) | Sky Event (All Acts) | Utility / Loot · Non-Lethal | **A** | **A** | **A** | **A** | `drift_escape` (slow horizontal traverse) | DPS race + risk/reward positioning to crack the Bazaar barge | N/A (Sky Event loot pinata) | Unique non-combat encounter | **D** | Sim **D** (`0/0`) · *Non-lethal by design* |

---

## 2. Act & Endgame Bosses (`5` Live in `ENEMY_ARCHETYPES` + `1` Asset-Pending)

| Boss (`kind`) | Origin Act | Add Policy | Overall Uniq. | Asset Fit | Attack Uniq. | Attack Theme Fit | Signature Special(s) & Movement | Closest Cousin / Overlap Risk | Target Diff. | Audit / Telemetry Baseline (`boss-audit`) |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :---: | :--- |
| **Baron von Whiskers** (`boss_zeppelin`) | Act 1 | Solo (0 adds) | **A** | **A** | **A** | **A** | Ponderous dirigible broadsides, diamond gates, boiler lulls, and colossal rolling **Imperial Yarn-Ball** (`"Taste my ball!"`) | Zero boss overlaps (sole owner of colossal piercing sphere) | **A** | `boss-audit` **PASS** (`5.8` hits/14s, `0` safe spots, `1014px` special shift) |
| **Arachne von Silk** (`boss_arachne`) | Act 2 | Scripted Brood Beat (P2/3 cap 2) | **A** | **A** | **A** | **A** | Wall-to-wall cavern silk perch gliding, **Crystal Silk-Trap Loom** (gentle 24% slow webs + 3–5 lane Amethyst Fang Skewer) | Zero boss overlaps (sole owner of multi-lane skewer + web loom) | **A** | `boss-audit` **PASS** (`9.7` hits/14s, `0` safe spots, `24%` fair slow) |
| **Ignis von Vulcan** (`boss_ignis`) | Act 3 | Solo (0 adds) | **A** | **A** | **A** | **A** | Foundry-gantry stance, aimed slag fans & splitting mortars, rolling **Tectonic Caldera** fissures, **Vulcan Crucible Meteor Slam** dive-plunge | Zero boss overlaps (sole owner of kinetic body dive-slam + caldera fissures) | **S** | `boss-audit` **PASS** (`9.4` hits/14s, `0` safe spots, `819px` travel) |
| **Lord Purr-dition** (`boss_purrdition`) | Act 4 | Solo (0 adds) | **A** | **A** | **A-** | **A** | Theatrical hovering sovereign, braided **Crimson Lightning Hose** sweeping beam, **Bone-Cage Sanctuary Seal** + **Crimson Smash** escape combo | Minor overlap: `boss_nyx_void` Form III+ also spawns sweeping beams | **S** | `boss-audit` **PASS** (`6.8` hits/14s, `30.9°–39.0°` beam sweep, `0` safe spots) |
| **Arch-Baroness Nyx** (`boss_nyx_void`) | Endless Dark (D-10..50) | Form I/IV escorts (T2 void-touched) | **B+** | **A** | **B** | **A-** | Evolving 5-Form boss: crescent volleys & splitting orbs (F1) → Void Gravity Wells (F2) → Twin Astrolabe Sweep Beams (F3) → Rift-Step teleports (F4) → Ascendant synthesis (F5) | Shares beam mechanic (F3+) with `boss_purrdition` and Void Wells with `void_maine_coon`; Form I has no player-tracking special (`boss-audit` flags Form I `shift=0px`) | **S** | `boss-audit` **4/5 PASS** (`7.2` hits/14s, `0` safe spots; Form I fails `special_targeting`) |
| **Grand Sovereign Bullion** (`boss_vault_king`) | Endgame Bounties *(asset shipped, handler pending wiring)* | TBD | **—** | **A** | **—** | **—** | Gilded bullion-armored Persian dreadnought sprite & portrait shipped (`DESIGN_BIBLE.md §4.4`); not yet registered in `ENEMY_ARCHETYPES` | Must differentiate cleanly from `boss_zeppelin` dirigible silhouette & patterns when wired | **S** | *Not yet registered in `ENEMY_ARCHETYPES`* |

---

## 3. Priority Refactor Queue (Actionable Findings from Baseline Audit)

1. **Priority #1 — Rework `spider_fang` (Act 2) to eliminate 100% clone overlap with `siamese_sniper` (Act 1)**:
   - *Problem*: Both perch high, lock a `0.5s` laser sightline, fire fast straight needles (`475` vs `490` px/s), and escalate to a 5-fan Miniboss.
   - *Act 2 Direction*: Lean into **Cinder Caverns Ambush & Silk Traps** — e.g., drop from upper cavern walls on a visible **vertical silk-thread rappel**, fire a **ricocheting/wall-splitting amethyst crystal burst** or **silk-tether bola** that roots/narrows lanes instead of a straight sniper laser.
2. **Priority #2 — Differentiate `void_sphynx` (Endless Dark) from `hell_imp` (Act 4) (`80%` overlap)**:
   - *Problem*: Both run the exact same flank-blink state machine (`approach → safe destination ring → departure burst → arrival crescent → perpendicular dodge`).
   - *Endless Dark Direction*: Replace generic flank-blink with a **mirror-decoy / twin phase-echo** or **orbital boomerang crescent** (e.g., leaves a lingering celestial afterimage that fires a delayed cross-shot 0.9s after the Sphynx slips away).
3. **Priority #3 — Differentiate `void_tuxedo` (Endless Dark) from `hell_warlock` (Act 4) (`80%` overlap)**:
   - *Problem*: Both hover-perch in the upper arena firing twin opposing-phase sinusoidal braided bolts; `void_tuxedo` lacks a distinct hazard/mechanic of its own.
   - *Endless Dark Direction*: Lean into **Aristocratic Fencing Duelist** — rapid lateral **en-garde dash-ripostes** across the upper-mid lane firing **angled fencing slash arcs** or **parry-shield brief stances** rather than parked wavy-bolt sniping.
4. **Priority #4 — Fix Form I `boss_nyx_void` `boss-audit` `special_targeting` & Beam Overlap**:
   - Give Form I a lightweight player-targeted Celestial Crescent / Meridian Slash signature so `boss-audit` passes 100% across all 5 bosses, and differentiate Form III's Twin Astrolabe Beams (e.g., rotating orbital scissors / fixed meridian cages) so `boss_purrdition` stays the sole continuous player-sweeping hose boss.
5. **Minor Polish Notes**:
   - `tabby_scout` (`±0.08` twin fork) & `hell_gargoyle` (base crossing scythes) hit `0` times on a completely stationary dead-center target in solo 1v1 simulation — fine inside multi-mob squads, but worth watching in telemetry if base solo pressure feels too low.
   - `spider_weaver` (raw upside-down sprite), `hell_warlock`, and `void_tuxedo` (upright portrait sprites) deviate from the strict top-down 6-o'clock orientation contract (`DESIGN_BIBLE.md §4.3`) — log for a future art pass.
