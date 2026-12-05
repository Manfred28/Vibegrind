---
name: winghound-boss-design
description: Design constitution and implementation checklist for authoring and iterating Winghound Act Bosses. Codifies bullet-hell (danmaku/shmup) boss design principles—unique identity, custom signature special attacks with tracked placeholder-to-bespoke asset quality, scripted patterns with intentional pacing lulls, and purposeful add design. Use whenever designing, reworking, or reviewing any Act Boss encounter.
---

# Winghound Boss Design Skill

Use this skill whenever designing, iterating on, or auditing any **Act Boss** encounter in *Winghound*. Regular mobs and stage minibosses are governed by `skills/winghound-enemy-design/SKILL.md`; this skill governs the **marquee Act-finale boss fights** (`boss_zeppelin`, `boss_arachne`, `boss_ignis`, `boss_purrdition`, and future Act 5+ bosses).

---

## 1. Core Bullet-Hell (Danmaku / Shmup) Boss Principles

A great bullet-hell boss is not an HP sponge spraying uniform projectiles—it is a **choreographed puzzle-generator** with personality, rhythm, and memorable spectacle:

1. **Scale Contrast & Hitbox Truthfulness**:
   - The boss commands the upper/arena stage as an imposing, expressive feline warlord (`70/30` critter-over-craft silhouette), while Barnaby weaves through space on a crisp, honest `9.5px` core hitbox.
   - Oversized projectiles, beams, and AoEs must align their **lethal hitbox tightly to their solid visual core** (never invisible padding, never misleading soft halos).
2. **Value Contrast & Layer Discipline (60–30–10)**:
   - Boss special attacks and bullets must always win foreground contrast over the calm biome backdrop (`60%`) and Barnaby's own fireworks (`30–100%` player shot opacity).
   - Telegraphs belong cleanly on the under-layer (`drawUnderlay`) or hazard layer so Barnaby's core hitbox is never obscured.
3. **Fair, Multi-Channel Telegraphing**:
   - Every lethal or screen-dominating special attack must announce itself clearly across **at least two channels**:
     - **Spatial / Visual Telegraph**: corridor rails, converging rings, sightlines, or prow inflation that locks its firing vector early enough (`0.65s–1.35s` depending on area coverage) for both Desktop and Touch pilots to reposition cleanly.
     - **Audio Telegraph**: distinct charge-up / pneumatic / horn cue so players can react by ear while watching their ship's hitbox.
     - **Personality Cue (Optional)**: punchy floating text and/or throttled Cockpit Radio callout reinforcing the boss's character.
4. **Readable Pattern "Chunking"**:
   - Group bullets into parsable lanes, fans, gates, spirals, or waves rather than random spray. A skilled pilot should read the intended dodge trick (micro-tap streaming, safe-gap threading, wide-arc sweeping, or flanking reposition) within `~0.25s`.

---

## 2. Unique Boss Identity (Zero Cookie-Cutter Templates)

**Strictly Forbidden**: Copy-pasting the same generic template (`Phase 1 aimed fan → Phase 2 rotating 8-spoke spiral + 2 adds → Phase 3 counter-rotating 10-spoke helix + 2 adds`) across multiple bosses.

Before writing a single line of AI code for a boss, fill out its **Boss Identity Card**:

| Field | Requirement |
| :--- | :--- |
| **Core Fantasy & Comedy Voice** | Who is this cat warlord and why is fighting them memorable/funny in 1930s pulp style? |
| **Movement Personality** | How do they occupy the sky? (e.g., ponderous dirigible broadside, rapid cavern wall-to-wall web-glider, heavy furnace anchor with slam surges, theatrical hovering sovereign.) |
| **1+ Signature Special Attacks** | Bespoke, non-generic moves with custom visuals/assets that define the encounter's climax moments (giant screen-filling spheres, arena-cutting sweeps, web snares, magma eruptions, bone-cages, etc.). |
| **Pattern Vocabulary** | Distinct bullet shapes & dodge puzzles (micro-tap aimed bursts, staggered broadside gates, wavy ribbons, splitting bombs, spirals). |
| **Add Policy** | Explicit choice: **Solo (0 adds)**, **Dedicated Add Phase**, or **Custom Boss Adds**—never boilerplate recurring trash pairs. |
| **Pacing & Lull Cadence** | Where does the fight peak, and where does it intentionally breathe? |

---

## 3. Custom Special Attacks & Placeholder-to-Bespoke Asset Workflow

Every Act Boss should have **at least 1 (ideally 1–2) signature special attacks** that break out of standard small bullets and feel visually iconic.

- **Placeholder Assets Are Encouraged Early**: Do **not** block gameplay iteration waiting on final painted art. Use fast, readable procedural Canvas 2D placeholders (or simple silhouette/vector prototypes) to prove the mechanic, telegraph timing, hitbox feel, and fun factor first.
- **Mandatory Honest Asset Quality Registration**: Whenever a boss special attack ships with a placeholder or bespoke asset, you **must** add/update an entry in **`DESIGN_BIBLE.md §4.4 (Living Asset Quality Register)`** with an honest grade:
  - `C` — Functional procedural Canvas placeholder (ships the mechanic cleanly; scheduled for future painted raster / bespoke art pass).
  - `B` — Polished multi-layer vector/procedural visual or static bespoke sprite.
  - `A` — Ship-ready painted 1930s gouache/ink asset matching the full Winghound visual bible.
- **Never Fake Polish**: Be candid in the register about what is placeholder so future art passes can systematically upgrade `C → B → A`.

---

## 4. Scripted Choreography, Phases & Intentional Lulls

Bosses should feel **authored and rhythmic**, like classic touhou/shmup spell-card sequences rather than a flat `if (fireCooldown <= 0)` timer:

- **Scripted Pattern Sequences**: Structure each phase (`Phase 1: 100–67%`, `Phase 2: 67–34%`, `Phase 3: 34–0%`) as an explicit ordered sequence of distinct beats (e.g., *Opening Salvo → Broadside Gates → Signature Special Attack → Recovery Lull → Loop*).
- **Phase-Transition Purgation & Breath (`1.0s–1.6s`)**:
  - Crossing a phase threshold clears nearby enemy bullets around Barnaby (`220–260px`), sounds the boss horn/shudder, triggers phase-shift chatter, and grants a **clean `1.0s–1.4s` fire pause** so the pilot can exhale, read the taunt, and reset positioning.
- **Intra-Phase Pacing Lulls (`0.8s–1.4s`)**:
  - Insert short, deliberate lulls after heavy signature attacks or intense bullet bursts (paired with subtle visual venting/reloading cues like steam puffs or cooling vents).
  - Lulls prevent sensory burnout, heighten contrast against peak bursts, and create exciting **risk/reward DPS windows**.

---

## 5. Purposeful Add Design (No Mandatory "2 Adds" Rule)

- **Default to Solo (`0` Adds)**: A boss does **not** need adds to feel threatening. Most bosses read cleaner and feel more iconic when the screen belongs to the boss's own patterns and signature specials.
- **When Adds *Are* Used, Make Them Intentional**:
  - **Thematic Fit**: Adds must reinforce the boss's identity (e.g., *Arachne von Silk* as a broodmother hatching spiderlings fits naturally; *Baron von Whiskers* or *Ignis* do not need generic escort pairs on a 14s respawn timer).
  - **Dedicated Add Phase**: Consider a scripted mid-fight phase where the boss briefly shifts to the backline/vents while a themed squad or wave deploys—rather than randomly dribbling 2 mobs mid-danmaku.
  - **Custom Boss Adds**: Prefer bespoke encounter pieces (destructible brass wing-turrets, silk egg sacs, magma totems, decoy shadow-clones) over recycled stage fodder whenever adds are a pillar of the fight.

---

## 6. Boss Personality & Mid-Fight Chatter

- Signature specials may trigger a short, punchy **Cockpit Radio callout** (`onBossSpecialChatter`) plus an on-canvas floating shout—keeping *Winghound*'s lighthearted 1930s cat-vs-dog banter alive mid-fight.
- **Throttle Discipline**: Enforce a cooldown (`>= 8–10s` or once per phase) on special-attack radio chatter so it never spams the transceiver or drowns out first-time story intros and phase-shift lines.

---

## 7. Current Act Boss Iteration Roadmap

| Act | Boss | Identity & Direction | Add Policy | Iteration Status |
| :--- | :--- | :--- | :--- | :--- |
| **Act 1** | **Baron von Whiskers** (`boss_zeppelin`) | *Pompous Imperial Dirigible Commander*: Scripted broadsides, diamond gates, boiler lulls, and his colossal screen-filling **Imperial Yarn-Ball** (`"Taste my ball!"`). | **Solo (0 adds)** | **Iterated (v1)** — Enlarged, brisk Giant Yarn-Ball special (`C+` placeholder logged in `DESIGN_BIBLE.md §4.4`), scripted 3-phase choreography & lulls. |
| **Act 2** | **Arachne von Silk** (`boss_arachne`) | *Crystal Loom Broodmother*: Cavern perch-to-perch silk gliding, odd-aimed silk ribbons & fangs (zero stand-still safe spots), **Crystal Silk-Trap Loom** (gentle 24% slow web zones + wide-aimed 3–5 lane Amethyst Fang Skewer), and intentional Brood Hatch beats. | **Scripted Brood Beat** (Phase 2/3 capped at 2 hatchlings with lull) | **Iterated (v2)** — Softened web slow (`0.76×`), tightened aimed volley coverage across all 3 phases, widened skewer aim clamp; passes `npm run boss-audit`. |
| **Act 3** | **Ignis von Vulcan** (`boss_ignis`) | *Volcanic Furnace Juggernaut*: Heavy foundry-gantry stance, aimed slag fans & splitting mortars, rolling **Tectonic Caldera** fissure chains, **Vulcan Crucible Meteor Slam** (player-tracked locked anvil crater + kinetic dive plunge + radial shockwave & flanking tremors), and dorsal steam-vent lulls. | **Solo (0 adds)** | **Iterated (v2)** — Replaced duplicate beam with bespoke **Vulcan Crucible Meteor Slam** (`C+` placeholder logged in `DESIGN_BIBLE.md §4.4`), tightened Phase 1 aimed slag fans; passes `npm run boss-audit`. |
| **Act 4** | **Lord Purr-dition** (`boss_purrdition`) | *Theatrical Crimson Sovereign*: Sole owner of the continuous braided **Crimson Lightning Hose** sweeping beam across all 3 phases, **Bone-Cage Sanctuary Seal** + **Sovereign Crimson Smash** escape combos, and Sovereign Flourish lulls. | **Solo (0 adds)** | **Iterated (v2)** — Unique continuous `crimson_lightning` sweeping Boss Beam (`C+` placeholder), Phase 3 center-lane coverage, Cage+Smash combo, chatter & lulls; passes `npm run boss-audit`. |

---

## 8. Pre-Ship Boss Implementation Checklist

Before shipping any new boss or boss iteration (Act 1–4 and all future Act 5+ bosses):
1. **Mandatory Automated Boss Quality Audit (`npm run boss-audit`)**:
   - **Auto-discovers every boss** registered in `ENEMY_ARCHETYPES` (`handler.isBoss === true`)—future bosses are tested automatically with zero manual registration.
   - Must exit `0` (**100% PASS**) across all automated gates:
     - *Stationary Threat (`stationary_threat`)*: Zero stand-still safe spots across all 3 phases & 6 arena positions (regular bullets must threaten stationary players; no `> 5.6s` threat droughts on core spots).
     - *Special Targeting (`special_targeting`)*: Signature specials must track left vs. right player positioning cleanly (`>= 220px` horizontal response).
     - *Beam Sweep Quality (`beam_sweep_quality`)*: Any beam special must sweep meaningfully across the arena (`min >= 20°`, `avg >= 28°`).
     - *Slow Moderation (`slow_moderation`)*: Any player slow zone must stay playable (`slowMult >= 0.68`, `radius <= 125px`).
     - *Pacing & Lulls (`pacing_and_lulls`)*: Phase transitions purge nearby bullets and enforce breathing lulls; intra-phase lulls exist.
     - *Death Cleanup & Mobility (`death_cleanup`, `boss_mobility`)*: Clean teardown on defeat; boss actively traverses the arena.
     - *Cross-Boss Uniqueness (`cross_boss_uniqueness`)*: Zero duplicate exclusive signature special mechanics (e.g., only one boss owns continuous beams, giant screen-filling projectiles, multi-lane silk skewers, or kinetic body dive-slams).
2. **Telegraph & Hitbox Honesty**: Does every special attack lock its lane/zone fairly (`>= 0.65s–1.25s`) and match its collision radius tightly to its solid visual core (including off-screen despawn margins `>= radius + 24px`)?
3. **Asset Quality & Roster Audit Logged**: Are all new special-attack placeholder or bespoke assets candidly graded in `DESIGN_BIBLE.md §4.4`, and is the boss's row in `ENEMY_ROSTER_AUDIT.md` (uniqueness, Act theme fit, Target Difficulty `D`–`S`, and overlap check) updated?
4. **Simulator Parity & Balance Gate**:
   - Confirm `scripts/playtest.ts` models any new giant bullets/hazards cleanly (including bot threat-radius awareness and despawn margins).
   - Run `npm run boss-audit`, `npm run balance` (100% invariant pass), and `npm run playtest` across the affected Act (`act_matched_b`, `human_casual`, `human_avg`, `human_ace`) to verify fair clear rates, hull tension, and TTK.

