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
| **Tabby Scout** (`tabby_scout`) | Act 1 | Fodder · Direct | **B** | **A** | **B-** | **A-** | `sine_weave` (mid-upper lanes) | Micro-tap strafe through alternating aimed nose & twin-fork volleys | Miniboss alternates 5-orb fan & 8-way radial + cone telegraph; T2 3–4 spread | Baseline Act 1 archetype (zero high overlaps) | **C** | Sim **C** (`4/0` Norm, `18/4` Mini) · *Pending live `ownerKind` data* |
| **Calico Bomber** (`calico_bomber`) | Act 1 | Heavy · Direct | **B** | **A** | **C+** | **A** | `cruise` (steady side-to-side) | Read wide yarn-bomb fan & flank | Miniboss 7-yarn lead fan + 8-way anti-orbit ring; T2 center bomb splits ×4 | Moderate overlap (`75%`) with `spider_weaver` (shared cruiser + spread) | **B** | Sim **B** (`6/2` Norm, `12/7` Mini) · *Pending live data* |
| **Siamese Sniper** (`siamese_sniper`) | Act 1 | Specialist · Direct | **A-** | **A** | **B+** | **A** | `sine_weave` / high relocate | Cross locked red sightline before snap | Miniboss 5-needle predictive fan; T2 faster `0.42s` lock + 3-needle spread | Sole owner of the high-perch laser-sightline sniper niche (zero high overlaps) | **B** | Sim **C** (`6/0` Norm, `10/5` Mini) · *Pending live data* |
| **Skitter-Cat** (`spider_skitter`) | Act 2 | Skirmisher · Direct | **A** | **A** | **A** | **A** | `chase_lunge` + perp sidestep dodge | Bait sightline pounce, sidestep long lunge | Miniboss & T2 chain 2 consecutive lunges + venom trail + 5-orb burst | Unique melee-lunge hunter (zero high overlaps) | **A** | Sim **A** (`9/4` Norm, `13/5` Mini) · *Pending live data* |
| **Crystal-Web Weaver** (`spider_weaver`) | Act 2 | Disruptor · **Indirect/Zoning** | **B+** | **B+** | **B** | **A** | `cruise` (mid-upper lanes) | Stay out of sticky cobweb patches while dodging arcs | Miniboss 8-way rotating crystal ring + aimed venom + wider `94px` webs | Moderate overlap (`75%`) with `calico_bomber` (differentiated by `web_slow`); *raw sprite faces UP (flipped 180° in renderer)* | **B** | Sim **B** (`5/3` Norm, `10/5` Mini) · *Indirect/Zoning* |
| **Gloom-Fang Ambusher** (`spider_fang`) | Act 2 | Specialist · Direct | **A-** | **A** | **A-** | **A** | `silk_rappel` (vertical ceiling silk-thread drop & reel) | Read vertical silk-drop apex & slip diagonal 4-way X-split amethyst bola lanes | Miniboss 3-bola 6-way split salvo + aimed twin fangs; Elite/T2 twin split bolas (+ center fang on T2) | Unique vertical ceiling-rappel ambusher (zero high overlaps; 0% overlap with `siamese_sniper`) | **B** | Sim **C** (`4/0` Norm, `4/5` Mini) · *Pending live data* |
| **Cinder-Drake Lynx** (`magma_lynx`) | Act 3 | Skirmisher · Direct | **B+** | **A** | **B** | **A** | `sine_weave` + sweeping fire-breath glide | Read cone telegraph, slip around sweeping flame curtain | Miniboss tracking 3-lane fire wall + 10-way anti-orbit ember ring; T2 +1 pulse + shards | Unique sweeping dragon-breath skirmisher (zero high overlaps) | **B** | Sim **C** (`3/0` Norm, `10/3` Mini) · *Pending live data* |
| **Furnace Tortie** (`magma_tortie`) | Act 3 | Heavy · Direct + Zoning | **A-** | **A** | **A-** | **A** | `cruise` (plants claws during nova charge) | Respect 360° nova ring, dodge splitting mortar & lava fissure | Miniboss 14+10 double nova ring, twin splitting mortars + lava fissure; T2 +3 nova spokes | Partial cousin to `void_maine_coon` (differentiated by 360° nova + lava fissure) | **A** | Sim **C** (`3/1` Norm, `6/6` Mini) · *Watch if base speed/cadence feels low* |
| **Pyro-Caracal** (`magma_caracal`) | Act 3 | Specialist · Direct | **B+** | **A** | **B+** | **A** | `orbit_stalk` / hover-weave | Rhythmic lateral S-curve weaving through twin flame-serpents | Miniboss 5-pulse tracking helix + spine lance; T2 +1 pulse + center lance | Unique sinusoidal flame-serpent caster (zero high overlaps) | **B** | Sim **C** (`1/1` Norm, `15/6` Mini) · *Pending live data* |
| **Brimstone Shrieker-Imp** (`hell_imp`) | Act 4 | Skirmisher · Direct | **A** | **A** | **A-** | **A** | `blink_flank` + perp sidestep dodge | Watch destination sigil, dodge departure X-cross + arrival snap | Miniboss (*Rakan-hiss*) chains 2 blinks + retaliatory spark-bolts when hit; T2 chains 2 blinks | Sole owner of the blink-flank shadow-rift ambush niche (zero high overlaps) | **B** | Sim **B** (`6/1` Norm, `12/6` Mini) · *Pending live data* |
| **Iron-Maw Gargoyle** (`hell_gargoyle`) | Act 4 | Heavy / Displacer · Direct + CC | **A** | **A** | **A** | **A** | `cruise` + hook windup (Miniboss adds cleaver lunge) | Dodge distance-converging crossing twin-scythes; sidestep lethal chain-hook pull | Miniboss (*The Scratcher*) alternates Claw Hook + 545px/s cleaver charge; Elite & T2 wield hook | Unique displacement brute (zero high overlaps; center gap closed) | **A** | Sim **B** (`5/0` Norm, `9/3` Mini) · *Hook CC adds strong indirect threat* |
| **Blood-Sigil Warlock** (`hell_warlock`) | Act 4 | Specialist · Direct + Zoning | **A-** | **B+** | **B+** | **A** | `orbit_stalk` / levitating hover | Evacuate delayed Blood-Sigil circles while dodging braided bolts | Miniboss 3-seal ritual triangle + double bolt braid; Elite/T2 2-seal pair | Sole owner of delayed Blood-Sigil rituals (zero high overlaps); *upright portrait sprite* | **B** | Sim **B** (`4/2` Norm, `8/6` Mini) · *Pending live data* |
| **Void-Walker Sphynx** (`void_sphynx`) | Endless Dark | Skirmisher · Direct | **A** | **A** | **A** | **A** | `orbit_stalk` (smooth elliptical astrolabe orbit) | Dodge immediate Void Shard snap, then track lingering Phase-Echo mirage's 0.8s delayed crossfire angle | Miniboss drops faster 0.68s 5-star Phase-Echoes + flips orbital spin vectors | Unique delayed Phase-Echo crossfire stalker (zero high overlaps) | **B** | Sim **B** (`8/0` Norm, `12/2` Mini) · *Pending live data* |
| **Abyssal Maine Coon** (`void_maine_coon`) | Endless Dark | Heavy · Direct + **Indirect/Zoning** | **B+** | **A** | **B** | **A-** | `cruise` (heavy brass-collar anchor) | Fight inward Void Gravity Well pull while threading 6-star split rings | Miniboss triple splitting orbs + guaranteed `108` pull gravity well every cycle | Partial cousin to `magma_tortie` (unique inward gravity pull; zero high overlaps) | **A** | Sim **C** (`4/0` Norm, `13/8` Mini) · *Indirect/Zoning* |
| **Eclipse Tuxedo Duelist** (`void_tuxedo`) | Endless Dark | Specialist · Direct | **A-** | **B+** | **A-** | **A** | `lateral_dash` (En-Garde horizontal fencing lunge) | Read glinting monocle & lateral dash corridor, weave diagonal mid-dash Void-Lance rake + finish thrust | Miniboss 5-lance rapid dash-rake + off-hand parry shards + 3-lance En-Garde finish thrust | Unique aristocratic fencing dash-riposte duelist (zero high overlaps); *upright portrait sprite* | **B** | Sim **B** (`6/1` Norm, `11/3` Mini) · *Pending live data* |
| **Gilded Persian** (`treasure_cat`) | Sky Event (All Acts) | Utility / Loot · Non-Lethal | **A** | **A** | **A** | **A** | `drift_escape` (slow horizontal traverse) | DPS race + risk/reward positioning to crack the Bazaar barge | N/A (Sky Event loot pinata) | Unique non-combat encounter | **D** | Sim **D** (`0/0`) · *Non-lethal by design* |

---

## 2. Act & Endgame Bosses (`5` Live in `ENEMY_ARCHETYPES` + `1` Asset-Pending)

| Boss (`kind`) | Origin Act | Add Policy | Overall Uniq. | Asset Fit | Attack Uniq. | Attack Theme Fit | Signature Special(s) & Movement | Closest Cousin / Overlap Risk | Target Diff. | Audit / Telemetry Baseline (`boss-audit`) |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :---: | :--- |
| **Baron von Whiskers** (`boss_zeppelin`) | Act 1 | Solo (0 adds) | **A** | **A** | **A** | **A** | Ponderous dirigible broadsides, diamond gates, boiler lulls, and colossal rolling **Imperial Yarn-Ball** (`"Taste my ball!"`) | Zero boss overlaps (sole owner of colossal piercing sphere) | **A** | `boss-audit` **PASS** (`5.8` hits/14s, `0` safe spots, `1014px` special shift) |
| **Arachne von Silk** (`boss_arachne`) | Act 2 | Scripted Brood Beat (P2/3 cap 2) | **A** | **A** | **A** | **A** | Wall-to-wall cavern silk perch gliding, **Crystal Silk-Trap Loom** (gentle 24% slow webs + 3–5 lane Amethyst Fang Skewer) | Zero boss overlaps (sole owner of multi-lane skewer + web loom) | **A** | `boss-audit` **PASS** (`9.7` hits/14s, `0` safe spots, `24%` fair slow) |
| **Ignis von Vulcan** (`boss_ignis`) | Act 3 | Solo (0 adds) | **A** | **A** | **A** | **A** | Foundry-gantry stance, aimed slag fans & splitting mortars, rolling **Tectonic Caldera** fissures, **Vulcan Crucible Meteor Slam** dive-plunge | Zero boss overlaps (sole owner of kinetic body dive-slam + caldera fissures) | **S** | `boss-audit` **PASS** (`9.4` hits/14s, `0` safe spots, `819px` travel) |
| **Lord Purr-dition** (`boss_purrdition`) | Act 4 | Solo (0 adds) | **A** | **A** | **A** | **A** | Theatrical hovering sovereign, braided **Crimson Lightning Hose** sweeping beam, **Bone-Cage Sanctuary Seal** + **Crimson Smash** escape combo | Zero boss overlaps (sole continuous player-aimed sweeping hose boss) | **S** | `boss-audit` **PASS** (`6.8` hits/14s, `30.9°–39.0°` beam sweep, `0` safe spots) |
| **Arch-Baroness Nyx** (`boss_nyx_void`) | Endless Dark (D-10..50) | Form I/IV escorts (T2 void-touched) | **A-** | **A** | **A-** | **A** | Evolving 5-Form boss: crescent volleys, splitting orbs & Singularity Well (F1) → Multi Gravity Wells (F2) → Twin Symmetrical Astrolabe Beams (F3) → Rift-Step teleports (F4) → Ascendant synthesis (F5) | Zero boss overlaps (`usesVoidWells` signature from Form I; F3+ symmetrical scissor beams stay distinct from Purr-dition's player-aimed hose) | **S** | `boss-audit` **PASS** (`9.2` hits/14s, `0` safe spots, `860px` special shift) |
| **Grand Sovereign Bullion** (`boss_vault_king`) | Endgame Bounties *(asset shipped, handler pending wiring)* | TBD | **—** | **A** | **—** | **—** | Gilded bullion-armored Persian dreadnought sprite & portrait shipped (`DESIGN_BIBLE.md §4.4`); not yet registered in `ENEMY_ARCHETYPES` | Must differentiate cleanly from `boss_zeppelin` dirigible silhouette & patterns when wired | **S** | *Not yet registered in `ENEMY_ARCHETYPES`* |

---

## 3. Baseline Status & Remaining Future Queue

- **Healthy Baseline Achieved**:
  - `npm run mob-audit -- --strict-uniqueness`: **PASS (0 high-overlap pairs, 0 stationary threat gaps, 16/16 mobs green)** after reworking `spider_fang` (Silk-Rappel Crystal Bola), `void_sphynx` (Celestial Phase-Echo Orbit Stalker), `void_tuxedo` (En-Garde Lateral Fencing Dash-Riposte), `hell_gargoyle` (distance-converging twin-scythes), and `tabby_scout` (alternating aimed/fork cadence).
  - `npm run boss-audit`: **28/28 checks PASS (100%)** across all 5 active bosses after giving `boss_nyx_void` Form I its player-targeted Singularity Well.
- **Remaining Future / Polish Items**:
  1. **Telemetry Corroboration Pass**: Once live & playtest runs accumulate canonical `ownerKind.channel` damage breakdowns, update the **Telemetry / Sim** column against the `D`–`S` Target Difficulty rubric (watching `magma_tortie` / `void_maine_coon` in particular if solo pressure runs below `A`).
  2. **Future Boss Wiring**: Implement `boss_vault_king` (*Grand Sovereign Bullion*) per `skills/winghound-boss-design/SKILL.md` with distinct gilded vault/coin-barrage mechanics that pass `npm run boss-audit` with zero overlap against `boss_zeppelin`.
  3. **Optional Art Orientation Pass**: `spider_weaver` (raw upside-down sprite flipped in renderer), `hell_warlock`, and `void_tuxedo` (upright portrait sprites) deviate from the strict top-down 6-o'clock orientation contract (`DESIGN_BIBLE.md §4.3`) — log for a future sprite-generation pass if desired.
