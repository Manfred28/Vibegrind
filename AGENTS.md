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

## Architecture Guardrails
- **Arena Hazards**: Register new hazards in `HAZARD_REGISTRY` (`src/game/engine/hazardRegistry.ts`) so simulation ticks, depth-ordered rendering, and stage/wave/sandbox resets stay in sync automatically.
- **Projectiles & Bullet Pool**: Keep pooled `PlayerBullet` defaults centralized in `createDefaultPlayerBullet` / `resetPlayerBulletExperimentalFields` (`src/game/engineState.ts`), and register fuse-end detonation behaviors in `BULLET_FUSE_HANDLERS` (`src/game/ordnanceCombat.ts`).
- **Persistence & Save Migrations**: Centralize `localStorage` keys in `src/game/persistence/storageKeys.ts`. Whenever changing `CampaignSaveState`, bump `CAMPAIGN_SAVE_VERSION` and add a forward migration step in `CAMPAIGN_MIGRATIONS` (`src/game/persistence/saveMigration.ts`) rather than discarding older saves.
- **UI Settings**: Read and mutate player settings via `useSettings()` (`src/contexts/SettingsContext.tsx`) instead of prop-drilling through intermediate views.
- **Production Assets**: Never commit telemetry dumps, playtest logs, or screenshots into `public/` (Vite copies `public/` verbatim into `dist/`).
