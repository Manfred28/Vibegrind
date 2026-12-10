# 0004 — *The Eternal Light* Twin Endgame, 1-Slot Keystone Relics & Unified Guidance (`v1.16.0`)

- **Date**: `2026-12-10`
- **Version**: `1.16.0` (Session 12B)
- **Files**: `src/game/eternalLight.ts`, `src/game/defenseCatalog.ts`, `src/game/defenseCompiler.ts`, `src/game/enemies/eternalLightCelestials.ts`, `src/game/enemies/solariusBoss.ts`, `src/game/engine/hazardsSystem.ts`, `src/game/engine/hazardsRenderer.ts`, `src/game/farmingAdvisor.ts`, `src/game/campaign.ts`, `src/game/engine.ts`, `src/hooks/useSavedProgress.ts`, `src/hooks/useSortieLoadout.ts`, `src/components/campaign/EternalLightSpirePanel.tsx`, `src/components/hangar/KeystoneRelicForgePanel.tsx`, `src/components/hangar/RelicRackPanel.tsx`, `scripts/mobAudit.ts`, `scripts/bossAudit.ts`, `scripts/balance.ts`

## Context & Design Problem
1. **Twin Endgame vs. One-Off "Post-Endgame"**: Framing *The Eternal Light* as a short one-and-done post-endgame epilogue risked leaving players with nowhere meaningful to replay after clearing `L-10`. Instead, *The Eternal Light* needs to stand beside *The Final Maw* as a co-equal, extended **Twin Endgame** loop where pushing Maw Abyssal Refits (`3×4`/`4×4` Bulkhead, Specialized Chassis) unlocks deeper Radiant Spire pushes, and Eternal Light Keystone Relics + `iLvl 91–140` drops push deeper Maw descents.
2. **Un-Tabling Defensive Relics Without Power Creep**: The pre-tabled 3-slot flat Relic rack caused spiky Act 1–4 power and stacked defensive caps past safe limits. Relics needed an endgame-only home with a single high-impact build-defining keystone decision and a long-horizon currency sink.
3. **Actionable Build Coaching Without Spam**: Players running pure single-target direct stacks (`Rivet Bolt` / `Flare` / `Drill`) frequently stalled on dense Endless Dark / Spire waves without realizing why, while veteran players needed one clean switch to mute advisory callouts across Campaign & Hangar.

## Decisions
1. **10-Stage Radiant Spire (`L-1..L-10`) × 5 Solar Crown Ascension Ranks (`Crown I–V`, Area Lv 91–140)**
   - Unlocks after breaching Maw `M-10` Void Inversion and activating **Celestial Compass** in the Abyssal Refit Ledger (plus a 1-click Dev Unlock in Settings).
   - Each Solar Crown spans 10 stages (`C1: Lv 91–100` through `C5: Lv 131–140`), with **Arch-Seraph Solarius** guarding `L-5` (*Aspect I*) and `L-10` (*Crown of Dawn*). Clearing `L-10` unlocks the next Solar Crown.
   - Super-linear Solar Seal yield multipliers (`1.0× → 1.55× → 2.35× → 3.5× → 5.2×`) give players a clear economic incentive to push higher Crowns while keeping standard weapon slot budgets strictly invariant (`STANDARD_MAX_WEAPON_SLOTS = 9`, `10` for Ten-Bore).
2. **3 Non-Splitting Celestial Mobs + Solo 0-Add Apex Boss (`boss_solarius_light`)**
   - Added **Choir-Hawk Ragdoll** (`light_seraph_ragdoll`, velocity-led delayed Prism Tripwires), **Bastion British Shorthair** (`light_bastion_shorthair`, rotating frontal Solar Shield Arc bypassed by Pierce/Beam/AoE/flanks + wall-ricochet Sun-Discs), and **Oracle Birman** (`light_oracle_birman`, expanding 52° Notched Halo-Mines + braking/curving Solar Sickles). Zero new split-bullet mobs (`3/22` split-family count preserved).
   - Added **Arch-Seraph Solarius** (`boss_solarius_light`), a solo 0-add cathedral dreadnought combining **Refracted Prism Relay Pylons**, **Choir Pendulum Curtains**, and **Expanding Notched Halo-Mines + Wall-Ricochet Sun-Discs** (registered in Direct Boss Sandbox Row 5 across Crowns `I / III / V`).
3. **1-Slot Build-Defining Keystone Relics & Solar Seals Awakening (`Rank 1–5`)**
   - Preserved `BOSS_RELIC_DROP_CHANCE = 0` in Acts 1–4 & Endless Dark; Relics drop exclusively in *The Eternal Light* and equip in a single **`RELIC_SLOT_COUNT = 1`** keystone socket.
   - Reworked all 11 original Relics into timeless, level-agnostic build-around keystones and added 2 new Eternal Light exclusives (**Solar Astrolabe** & **Cathedral Refractor** -> **13 Keystones** total).
   - Added **Solar Seals** awakening progression (`Rank 1 → 5`: potency scaling, Rank 3 Secondary Keystone Twist, Rank 4 2nd Celestial Imprint slot + lockable imprint etching at `95`/`190` Seals, Rank 5 `1.25×` Solar Apex) plus Relic salvage locking & Solar Seal salvage.
   - Enforced strict `< 100%` defensive mitigation ceilings even with a Rank 5 Keystone Relic atop a full `4×4` Mythic `iLvl 140` Defense Bulkhead (`ARM <= 90%`, `EVA <= 85%`).
4. **Unified Player Guidance Flag & Hangar Low Wave-Clear Callouts**
   - Persisted `playerGuidanceEnabled` (default `true`) inside `winghound_progress_v1` with a Settings toggle and inline **"Hide Tips"** button.
   - Gated both Campaign/Post-Defeat `farmingAdvisor.ts` recommendations (extended with Eternal Light Spire farm routing) and Hangar `evaluateBuildClearGuidance` (`filledSlotCount >= 3 && swarmDps < singleTargetDps * 1.15`) + Barnaby Mechanic `'low_wave_clear'` remarks behind the unified flag.
5. **Explicit Deferral**: Mechanical Legendaries (`mythic` modifiers/chassis) and Ordnance Flow/Manifold modules remain deferred to Session 12C+ so Twin Endgame progression stabilizes first.

## Verification
- `npm run boss-audit`: **41/41 PASS** across all 7 active bosses (`boss_solarius_light`: `0` safe spots, `834px` tracking shift, `0` adds, `0` shared specials).
- `npm run mob-audit -- --strict-uniqueness`: **PASS** across all 23 mobs (`0` overlap pairs, `6/6` Acts pass straight-line anti-strafe gate, Lv 55 speed cap & miniboss cleanup green).
- `npm run balance`: **53/53 assertions PASS** (including Assertion 53 verifying 13 timeless Keystones, `RELIC_SLOT_COUNT = 1`, `BOSS_RELIC_DROP_CHANCE = 0`, Spire Lv 91–140, Solar Seal multipliers, Rank 4 lockable etching, Rank 5 `4×4` cap safety `ARM=86% / EVA=67%`, and `evaluateBuildClearGuidance`).
- `npm run playtest:parity`: **PASS** (`0/17` parity alerts, `4/4` endgame combo regressions PASS).
- `npm run playtest`: **PASS** (12-stage headless campaign run green).
