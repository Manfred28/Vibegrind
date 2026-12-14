---
name: winghound-craft-audit
description: Periodic presentation-craft and anti-AI-slop audit rubric for Winghound. Summarizes concrete visual, sprite-pipeline, writing, audio, and UI tells to watch for, logs historical Winghound examples (fixed and open), and defines a repeatable audit workflow. Use periodically before milestones or whenever adding new art, dialogue, audio, or UI chrome.
---

# Winghound Craft & Anti-Slop Audit Skill

Use this skill periodically to evaluate whether *Winghound*'s **presentation layer** (art, sprites, dialogue, audio, UI) matches the craft and rigor of its **systems layer** (`chainCompiler.ts`, balance audits, telemetry).

> **Explicit Scope Boundary**: Winghound's genre-escalating themes (1930s aviation → spider caverns → molten core → ashen sanctum → endless void → eternal light) are an **intentional creative choice** by the developer. Do **not** flag thematic escalation or biome variety as "AI slop."

---

## 1. The Five Pillars to Audit

### Pillar 1: Character & Vehicle Consistency
- **What to watch for**: The same character changing breed, face shape, outfit, or art style between title art, radio portraits, hangar scenes, and combat sprites; or vehicles changing primary livery color without narrative reason.
- **Rule**: Whenever generating or editing any recurring character (Barnaby, Gilded Baron, recurring Act bosses), **always pass canonical reference images** (`hangar_barnaby_proud_grin_1796911249065.jpg` and `barnaby_pilot_portrait_v2_1797019761337.jpg` for Barnaby) so breed, fur, goggles, jacket, and scarf stay locked.
- **Visual inspection rule**: Always view generated images directly before committing—never trust a filename or prompt alone. Verify top-down foreshortening carefully (e.g., on a top-down pilot facing up, goggles pushed onto the forehead sit *behind/below* the eyes toward the tail—don't mistake valid top-down anatomy for a bug, and don't miss genuine anatomical errors like extra limbs or melted faces).

### Pillar 2: Sprite Pipeline, Perspective & Animation
- **What to watch for**:
  - **Unintentional perspective clashes**: Mixing flat side-profiles or clipped head-only portrait busts with overhead combat planes without a deliberate rule. Note: vertical shmups do **not** require organic enemies/bosses to be strictly upside-down (6 o'clock)—high-angle overhead 3/4 forward-facing often reads much better for feline faces and bosses, while aircraft/ships read best overhead facing down.
  - **Green-screen JPEG degradation**: Runtime chroma-keying (`chromaKeyToTrimmedCanvas` in `src/game/sprites.ts`) on `#00FF00` `.jpg` files causes ringing/erosion on thin whiskers, propellers, and antennae, and inflates repo/load weight (~75 MB across 100 JPEGs).
  - **Static cutout stiffness**: Relying solely on squash/stretch/wobble (`src/game/unitAnimations.ts`) for marquee units when even 2–3 real keyframe poses (idle/bank/fire) would dramatically raise perceived craft.
- **Rule**: Follow `skills/winghound-asset-generation/SKILL.md` for all new or regenerated art (reference-locking, per-class perspective rules, bold closed ink contours, and keeping thin whiskers off `#00FF00` JPEG edges).

### Pillar 3: Writing, Dialogue & Radio Hygiene
- **What to watch for (LLM-voice tells)**:
  - Heavy **em-dash banter cadence** (`"Well, well—a plump little terrier..."`, `"Fine—no tea, just fangs!"`).
  - Relentless pun saturation or interchangeable boastful villain monologues.
  - Self-aware meta-lampshading (`"official logbook entry: NOTHING makes sense anymore!"`) used as a crutch.
  - **Mid-combat radio spam**: Bosses firing chat popups on repeated special attacks while the player is dodging bullet-hell patterns.
- **Rule**:
  - Keep mid-combat barks **short, punchy, and rare** (under ~65 characters where possible, zero em-dash filler, and never repeating on every special attack cast).
  - Reserve longer character beats for first-visit story intros/defeats and safe non-combat spaces (Hangar, Bazaar, Campaign Map).

### Pillar 4: Audio Craft (Zero-Cost Path)
- **What to watch for**: Raw WebAudio oscillator/noise bursts (`src/game/audio.ts`) and 24–32 step looping synth tracks (`src/game/musicEngine.ts`) immediately signal "AI-coded browser prototype" to players.
- **Zero-cost upgrade path**:
  - Replace high-frequency combat SFX first (shots, impacts, explosions, UI clicks, loot chimes) with **CC0 sampled `.ogg`/`.mp3` assets** (Kenney.nl, Freesound CC0 filter, Sonniss GDC free bundles, OpenGameArt CC0) played via WebAudio `AudioBuffer` with slight pitch/gain randomization (`±6%`).
  - Swap procedural biome loops for **CC0 / Public Domain** music loops (FreePD, OpenGameArt CC0, Pixabay free commercial license) while keeping `SoundEngine` / `MusicEngine` as a fallback if an audio file fails to load.

### Pillar 5: UI Diegesis vs. SaaS Chrome
- **What to watch for**: Generic dark-slate Tailwind cards, `lucide-react` icons, and dense stat-badge pills making the game feel like a web dashboard wrapped around a canvas.
- **Rule**: Preserve Winghound's brass/ivory/cockpit identity (`src/index.css`), prefer bespoke SVG/illustrated iconography (`WeaponIcon`, `ModuleIcon`, `RelicIcon`, `CraftOrbIcon`, `BrassScripIcon`) over generic `lucide-react` UI glyphs on gameplay surfaces, and keep HUD chrome minimal during active sorties.

---

## 2. Historical Examples Log (Living Record)

Update this table whenever an issue is caught or resolved so future audits don't regress.

| Date / Milestone | Pillar | Concrete Example | Status |
| :--- | :--- | :--- | :--- |
| 2026-12 | Visual Consistency | `barnaby_pilot_portrait_1795805155837.jpg` depicted Barnaby as a smooth-coated beagle/foxhound while all 3 hangar arts (`hangar_barnaby_*`) and `dog_barnaby_player` depicted a scruffy rusty wirehaired terrier. Replaced with reference-locked `barnaby_pilot_portrait_v2_1797019761337.jpg`. | **Fixed** |
| 2026-12 | Writing / Radio | Boss special attacks fired radio chatter on every repeat cast (`castIndex > 0`), `replaceQueuedPrefix` in `useWinghoundEngine.ts` had a key mismatch (`boss_phase_${bossKind}_` vs `${bossKind}_phase_`), and boss phase/special barks leaned on em-dash LLM banter. Restricted special callouts to first cast + cooldown, fixed prefix replacement, and tightened barks. | **Fixed** |
| 2026-12 | Visual Consistency | Barnaby's biplane livery differed between `winghound_title_keyart_1795805156202.jpg` (brass/gold with red trim) and `dog_barnaby_player_1795831769523.jpg` (solid crimson with brass trim). Replaced with 3-frame brass/gold + crimson-trim banking sheet `player_barnaby_sheet_1797043597962.jpg`. | **Fixed** |
| 2026-12 | Visual Consistency | `charybdis` and `solarius` in `RADIO_SPEAKERS` pointed at `#00FF00` combat sprites, and all radio portraits were static single-mood crops. Wired `portrait_charybdis_maw_1796833547109.jpg` + new `portrait_solarius_light_1797043596528.jpg` (10/10 painted portraits) and added reactive `PortraitMood` expression switching & animations. | **Fixed** |
| 2026-12 | Sprite Pipeline | Animated **100% (35/35)** of combat sprites: 11 hand-painted 3-frame horizontal sprite sheets (all 8 bosses + `player_barnaby` + `tabby_scout` + `treasure_cat`) plus 24 load-time 3-frame articulated keyframe combat units (and articulated T2 bespoke poses). Optional `#00FF00` JPEG → pre-keyed WebP/PNG startup optimization remains queued. | **Fixed** (combat anims) |
| 2026-12 | Sprite Pipeline & UI | Upgraded all 14 non-experimental projectiles (`sprites.ts`, `projectilesRenderer.ts`, `effectsRenderer.ts`, `ordnanceCombat.ts`, `ProjectileIcon.tsx`) to 2× HiDPI dark-inked (`#16121A`) 1930s gouache stamps, bespoke per-archetype live flight animations/trails/shrapnel, 6 custom non-experimental blast rings, upgraded zones/beams/sirens/chaff, and metallic-shaded Hangar plaque SVGs (`A-` honest grade; procedural Canvas/SVG rather than hand-painted raster flipbooks, and 8 experimental projectiles remain queued). | **Fixed** (core 14) |
| 2026-12 | Writing / Story | Full story & radio chatter revamp for Act intros, boss intros/defeats, and Bazaar copy (trimming em-dash density, pun fatigue, and meta-lampshading like `DEPTH_15_T2_DEBUT_SCRIPT`). | **Open** |
| 2026-12 | Audio | Procedural WebAudio SFX (`audio.ts`) and 2-bar synth music loops (`musicEngine.ts`) need migration to free CC0 sampled SFX + composed loops. | **Open** |

---

## 3. Periodic Audit Checklist (Run Before Releases / Milestones)

1. **Asset Spot-Check**: Open any newly added character/boss images side-by-side with canonical references. Verify consistent breed/silhouette, top-down orientation (for combat units), and clean edges after chroma-keying.
2. **Dialogue Hygiene Check**:
   - Inspect new lines in `src/game/radioChatter.ts` for em-dash overuse (`—`), generic AI banter rhythms, or overly long combat lines (`> 80` chars during active fights).
   - Verify no new combat barks spam on repeated attack loops.
3. **Audio & UI Check**:
   - Confirm new weapons/hazards don't rely on harsh unattenuated oscillator spikes, and new UI panels don't regress into generic dashboard card clutter.
4. **Update the Log**: Record newly discovered craft debt or completed fixes in §2 above.
