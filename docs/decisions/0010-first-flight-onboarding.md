# 0010 — First-Flight Onboarding & Zero-Pause Tutorial Overhaul

## Metadata
- **Date**: `2026-12-19`
- **Game/Balance Version**: `1.17.0`
- **Status**: `Accepted`
- **Affected Files**: `src/game/tutorialCopy.ts`, `src/game/tutorialTriggers.ts`, `src/game/glossary.ts`, `src/game/telemetry.ts`, `src/game/radioChatter.ts`, `src/game/persistence/saveMigration.ts`, `src/hooks/useTutorials.ts`, `src/hooks/useRadioChatter.ts`, `src/hooks/useSavedProgress.ts`, `src/hooks/useSortieLoadout.ts`, `src/hooks/useWinghoundEngine.ts`, `src/components/HudOverlay.tsx`, `src/components/hud/HudEncounterStrip.tsx`, `src/components/HangarModal.tsx`, `src/components/CampaignMap.tsx`, `src/components/BazaarModal.tsx`, `src/components/SpotlightTutorialOverlay.tsx`, `src/App.tsx`

## Context & Observed Data
- Playtest reviews of the opening 1-1 → 1-3 loop highlighted three recurring onboarding friction points:
  1. **Combat-pausing tutorial modals** froze the action right when the player scooped their first `On Hit` crate (1-1), first Energy Shield cube (1-2), first armored enemy (Act 3), or dense-bullet tip, breaking arcade flow and forcing Hangar trips mid-wave.
  2. **Over-prescriptive multi-step click-here scripts** in the Hangar (2-step Ordnance + 3-step Defense) read like tax forms rather than letting players experiment with their gun and immediately see cause and effect.
  3. **Scattered, drifting tutorial copy & state**: tutorial flags, timers, and `setCombatPaused` side effects lived inline inside `src/App.tsx`, while long strings (including the retired `"Craft Forge"` label and the inline Void-Decay lag percentage table) crept past readable lengths without automated checks.

## Decision
1. **Zero Combat Pauses from Tutorials**:
   - Extracted all tutorial state, readiness logic, timers, and telemetry out of `src/App.tsx` into `src/hooks/useTutorials.ts`. `useTutorials` never calls `setCombatPaused`.
   - Removed blocking `<SpotlightTutorialOverlay>` combat modals from `HudOverlay.tsx`.
2. **Stage 1-1 Live `On Hit` Auto-Equip Payoff**:
   - Added pure helper `autoEquipStageOneOnHit()` (`src/game/tutorialTriggers.ts`), wired into `useSortieLoadout.collectLootImmediate` on Stage 1-1 `on_hit_trigger` pickup:
     - Starter chain (`Rivet Bolt → On Kill → Arc Spark`): swaps `On Hit` into Slot 1 and stows displaced `On Kill` in cargo so `Rivet Bolt → On Hit → Arc Spark` fires immediately in combat.
     - Already has `On Hit` or full custom chain: preserves player build and stows in cargo.
     - Modified chain with an empty open slot: fills the first empty open slot.
   - Fires a `barnaby` radio transmission (`buildOnHitAutoEquipTransmission`) with `bypassHold: true` (honored by `useRadioChatter.ts`) so the HUD briefing hold never suppresses the payoff line.
3. **Guaranteed 1-1 First-Clear Reward (`iLvl 1` Standard `Flak Canister`) & Goal-Framed First Hangar Lesson**:
   - Wired into `useSortieLoadout.recordStageClear`: on first-ever clear of `act1-1` (`!clearedStageIds.includes('act1-1')`), awards a guaranteed `iLvl 1` Standard **Flak Canister** (`flak_canister`) in cargo and flags `firstStageOneClear` on the debrief banner so `CampaignMap.tsx` emphasizes the **Hangar** button with a brass pulse and hint.
   - Opening the Hangar with this lesson pending runs a 3-state lesson:
     - **Card 1 (`readout`)**: spotlights `[data-tutorial-target="ordnance-chain-readout"]` with plain-language copy (*"This is your gun, in plain words. Every hit now fires Arc Spark."*).
     - **Card 2 (`goal`)**: non-blocking floating card (*"Put a new module in an open slot."*) with **no scrim and no premature highlight**. Highlights the suggested cargo module / slot **only after ~8 s of inactivity or a wrong action** (clicking a locked slot, swapping existing slots, unequipping, scrapping, or switching bays), emitting `tutorial_hint_revealed`.
     - **Done (`done`)**: displays a visible **Before → After** chain readout comparison alongside Single DPS, Crowd DPS, and Fire Rate deltas computed via `describeCastPlan` and `evaluateBuildForAct`.
   - Skipping at any step never blocks and marks `tutorialCompleted` immediately.
4. **Stage 1-2 Defense Calm Window + Generic First-Seen Tab Spotlight Registry**:
   - Scooping Stage 1-2's scripted Energy Shield cube never pauses combat; it fires one non-blocking radio/HUD line (*"Shield cube grabbed. Fit it in the Hangar after this wave."*) and highlights the HUD Hangar button only during calm windows between waves (`waveBannerText` or `enemiesRemaining <= 0`).
   - Replaced the 3-step Defense Hangar tutorial with `FIRST_SEEN_SPOTLIGHT_REGISTRY` (`hangar_defense_tab`, `hangar_cargo_filters`, `hangar_forge_tab`, each ≤ 25 words), persisted in `SavedProgress.seenSpotlights`.
   - Backward compatibility: `parseSavedProgress` derives initial `seenSpotlights` from legacy flags (`defenseTutorialCompleted`, `tutorialCompleted`, `orbTutorialCompleted`) when `seenSpotlights` is absent, so existing saves never see redundant spotlights. `"Reset tutorials"` clears `seenSpotlights` to `[]` to replay the full flow.
5. **Centralized Copy Budgets, `<Term>` Integration & Telemetry**:
   - Centralized all tutorial/spotlight strings in `src/game/tutorialCopy.ts` and enforced word budgets + zero `"Craft Forge"` occurrences via `src/game/__tests__/tutorialCopy.test.ts`.
   - Act 3 Armor uses a ≤ 14-word non-blocking HUD banner with `<Term id="armor_shell">` and `<Term id="armor_broken">` plus a radio line and short `"Armor Broken! Burst now!"` follow-up.
   - Void-Decay is trimmed to one sentence (*"Modules far below your level weaken over time."*) with the lag percentage ramp moved into `<Term id="void_decay">`.
   - Forge steps rename `"Craft Forge"` → `"Forge"` and match Forge v2 UI (Forge Tools, Forge Notes drawer, benches); Bounty/Writ spotlights in `CampaignMap.tsx` and `BazaarModal.tsx` are trimmed without changing trigger logic.
   - Added `trackTutorialEvent(event, props)` (`tutorial_shown`, `tutorial_step_completed`, `tutorial_skipped`, `tutorial_completed` with `durationMs`, `tutorial_hint_revealed`) with a 200-entry local inspection ring buffer in `src/game/telemetry.ts`.

## Reasoning & Trade-offs
- **Why `Flak Canister` instead of `Heavy Shot` for the guaranteed 1-1 first-clear reward**:
  - The starter weapon (`sopwith_rivet`) has 3 open slots, all filled after 1-1's `On Hit` auto-equip: `[Rivet Bolt, On Hit, Arc Spark]` (`137` single DPS / `196` swarm DPS with standard `On Hit`, `0` issues).
  - Compiling and evaluating `Heavy Shot` (`heavy_brass`, a modifier) against this 3-slot barrel showed it is a trap on every slot:
    - Slot 0 (`Heavy Shot → On Hit → Arc Spark`): breaks `On Hit` (dead-slot warning, single DPS drops to `99`).
    - Slot 1 (`Rivet Bolt → Heavy Shot → Arc Spark`): overwrites the `On Hit` trigger the player just learned and drops DPS by `-23%` (`137 → 106` single, `196 → 159` swarm).
    - Slot 2 (`Rivet Bolt → On Hit → Heavy Shot`): breaks both `On Hit` and `Heavy Shot` (dead-slot warnings).
  - By contrast, an `iLvl 1` Standard **`Flak Canister`** (`flak_canister`, projectile; kept `standard` for deterministic stats with no random affix roll) is a clean upgrade on Slot 2 (`Rivet Bolt → On Hit → Flak Canister`: `0` issues, preserves `On Hit`, upgrades DPS from `137 / 196` to **`157` single (+15%) / `236` swarm (+20%)**, and produces an unmistakable 5-shrapnel burst on every hit in Stage 1-2) and also compiles with `0` issues on Slot 0.
- **No `CampaignSaveState` version bump required**: `seenSpotlights` belongs to `SavedProgress` (`winghound_progress_v1`) alongside all other tutorial completion booleans, and first-clear detection for 1-1 reuses `!clearedStageIds.includes('act1-1')`, keeping campaign save schema at v5 cleanly.

## Rejected Alternatives
- **Pausing combat with a brief slow-motion time-scale during 1-1/1-2 drops**: still breaks arcade rhythm on first flight and complicates bullet-timing feel; zero-pause live auto-equip + calm-window highlight felt dramatically cleaner.
- **Giving the starter weapon a 4th empty open slot solely for `Heavy Shot`**: alters Act 1 DPS curve and starter weapon progression balance (explicitly out of scope); `Flak Canister` keeps the 3-slot chassis untouched while still teaching meaningful barrel editing.
- **Keeping separate bespoke Hangar tutorial flows per tab (Defense, Forge, Cargo)**: duplicates spotlight logic and creates modal fatigue; the shared `FIRST_SEEN_SPOTLIGHT_REGISTRY` keeps future tabs consistent and bounded to ≤ 25 words.

## Verification & Revisit Triggers
- **Verification**:
  - `npm run lint` (`tsc --noEmit && oxlint src scripts`): 0 errors.
  - `npm test`: 28 test files, 236 tests passing (covering `autoEquipStageOneOnHit`, readiness predicates, calm-window Defense gating, `FIRST_SEEN_SPOTLIGHT_REGISTRY`, legacy `SavedProgress` migration, tutorial telemetry buffer, and centralized copy word-limit & terminology guards).
  - `npm run build`: clean Vite production bundle.
  - `npm run trigger-audit`: 17/17 trigger checks passing.
  - Playwright verification (desktop `1280×720` and mobile landscape `844×390`): Start Campaign → Start 1-1 → Launch shows non-blocking 1-1 HUD with zero combat spotlights; First-Hangar lesson walks Card 1 → Card 2 (no premature hint) → Done Before/After diff; Defense new-tab spotlight displays once on first Hangar visit with a cube.
- **Revisit Triggers**:
  - If a future Hangar firing-range / live chain preview is added, Card 2 / Done in the First-Hangar lesson can link directly into it.
  - If starter chassis ever shifts to 4 slots, re-evaluate whether a modifier reward (such as `Heavy Shot`) becomes strictly positive alongside `Flak Canister`.
