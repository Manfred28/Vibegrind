# Winghound Agent Instructions

## Default Delivery Workflow (Auto-PR)
- **Skip the review/approval pause before creating a PR.** When a coding task is complete and verified, proceed directly to committing, pushing, and opening or updating the pull request without waiting for user confirmation.
- **Branching**: Always work on a descriptive feature/fix/refactor branch (e.g., `refactor/...`, `feat/...`, `fix/...`, `balance/...`). Never push directly to `main`.
- **Create or update the PR**:
  - If the current branch does not yet have an open PR, push the branch and create a PR against `main` via `gh pr create --base main --head <branch> --title "..." --body "..."`.
  - If the current branch already has an open PR, push the new commits and update the PR title/body if scope changed via `gh pr edit`.
  - Always report the resulting PR URL in the final response.

## Required Verification Before Pushing
Run these checks before opening or updating a PR:
1. `npm run lint` (`tsc --noEmit`)
2. `npm test` (Vitest unit tests)
3. `npm run build` (production Vite bundle)
4. When touching combat, triggers, enemies, waves, or balance, also run the relevant audit scripts:
   - `npm run trigger-audit`
   - `npm run mob-audit`
   - `npm run boss-audit`
   - `npm run balance` (for balance/scaling changes)
   - `npm run scenario-audit` (when touching modules, projectiles, triggers, statuses, enemies, or waves; fails only on failures missing from `scripts/fixtures/scenarioAuditBaseline.json`; regenerate `src/game/balanceCalibration.generated.json` with `--write-calibration` in the same PR when projectile physics change)
   - `npm run pilot-audit` (when touching Endless Dark enemies, stages, item scaling or defence): automated pilots fly the real engine. Save a run with `--out before.json` first and use `--compare before.json` after.
   - `npm run engine-trace` for refactors of engine code that must not change gameplay: run it with `--out base.json` before the change and `--compare base.json` after. It drives the real `WinghoundEngine`, which the playtest-based audits above do not. Any difference is a behaviour change.

## Architecture Guardrails
- **Engine Layout**: `src/game/engine.ts` is a thin shell (canvas, frame loop, tick order, public API). Put game logic in `src/game/engine/*` as functions taking the shared `EngineRuntime` (`src/game/engine/runtime.ts`). `src/game/engineState.ts` and `src/game/ordnanceCombat.ts` only re-export `src/game/world/*` and `src/game/ordnance/*`; add code to those folders, not to the entry points.
- **Arena Hazards**: Register new hazards in `HAZARD_REGISTRY` (`src/game/engine/hazardRegistry.ts`) so simulation ticks, depth-ordered rendering, and stage/wave/sandbox resets stay in sync automatically.
- **Projectiles & Bullet Pool**: Keep pooled `PlayerBullet` defaults centralized in `createDefaultPlayerBullet` / `resetPlayerBulletExperimentalFields` (`src/game/world/playerBulletDefaults.ts`), and register fuse-end detonation behaviors in `BULLET_FUSE_HANDLERS` (`src/game/ordnance/bulletFuses.ts`).
- **Ordnance Role Inventory & Niche Rules (`ORD-R1..R12`)**: Every module blueprint requires an entry in `MODULE_ROLES` (`src/game/moduleRoles.ts`); changing an existing row needs a decision record. Player code may slow enemy bullets (zone, once, ≥ 0.60×) but never remove or redirect them (Chaff is the only exception, `ORD-R2`). Secondary damage (`ORD-R12`) never crits, applies Charge, or recurses.
- **Module Drop Pools & Schematics**: Every generator that picks module archetypes (drops, Bazaar, bounty caches, locked weapon slots) must use a pool from `getAllowedModuleIdsForAct(act, schematics)` (`src/game/campaign.ts`) or the catalog's `DEFAULT_DROP_MODULE_ARCHETYPES` fallback; `isModuleInDropPool` (`src/game/schematics.ts`) is the only gate. Unowned Endless Dark Schematic modules must never drop. New archetypes ship either in a campaign Act table or as a `SCHEMATICS` row, never behind a flag. Re-run `npm run scrip-audit` after loot, salvage or Endless Dark pacing changes.
- **Persistence & Save Migrations**: Centralize `localStorage` keys in `src/game/persistence/storageKeys.ts`. Whenever changing `CampaignSaveState`, bump `CAMPAIGN_SAVE_VERSION` and add a forward migration step in `CAMPAIGN_MIGRATIONS` (`src/game/persistence/saveMigration.ts`) rather than discarding older saves.
- **UI Settings**: Read and mutate player settings via `useSettings()` (`src/contexts/SettingsContext.tsx`) instead of prop-drilling through intermediate views.
- **Production Assets**: Never commit telemetry dumps, playtest logs, or screenshots into `public/` (Vite copies `public/` verbatim into `dist/`).

## Design Harness & Scans (`harness/`)
- **What's Next / Scans**: Follow `skills/whats-next/SKILL.md` and `harness/METHOD.md` when asked what to work on next or after major milestones.
- **Living Harness Files**: `harness/README.md` indexes `VISION.md`, `FEATURES.md`, `VISUALS.md`, `BACKLOG.md`, `DECISIONS.md`, `PLAYLIST.md`, and `TEMPLATES.md`. Keep one fact in one place—link to `DESIGN_BIBLE.md`, `ENEMY_ROSTER_AUDIT.md`, `docs/decisions/README.md`, and `docs/plans/BALANCE_HANDOFF.md` rather than duplicating their tables.
- **Blind Scoring Rule**: Never pass `harness/DECISIONS.md` or earlier scores to reviewers who score a design or feature; copy out only the scorecard they need.

