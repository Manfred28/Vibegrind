# Brief 05: Maintainability Refactor Plan

## Goal

Make Winghound cheaper and safer to change. Adding a boss, mob, projectile or UI surface should touch few files and be covered by tests. Do it as a series of small PRs that keep behaviour identical. **No gameplay changes inside refactor PRs.**

## Why

Numbers verified Dec 2026; `BACKLOG.md` §12 is out of date:

- **Large files.** `ordnanceCombat.ts` is 5,375 LOC, `engine.ts` 4,135, `engineState.ts` 3,173, `scripts/balance.ts` 5,597 and `scripts/playtest.ts` 3,934.
- **Huge functions.**

  | Lines | Function | Location |
  |---|---|---|
  | 1,324 | `renderPlayerBullets` | `projectilesRenderer.ts:166` (backlog said 489) |
  | ~947 | `emitCastNode` | `ordnanceCombat.ts` |
  | ~837 | `updatePlayerBullets` | `ordnanceCombat.ts` |
  | 615 | `setupWave` | `engine.ts:1142` (backlog said 354) |
  | 411 | `handleEnemyDeath` | `engine.ts` |
  | 227 | `emitHudSnapshot` | `engine.ts` |
  | ~3,780 | `runInvariantAssertions` | `scripts/balance.ts:361` |
- **Enemy special cases everywhere.** 123 checks of the form `kind === 'boss_x'` are scattered across `unitAnimations`, `ordnanceCombat`, `progression`, `engine`, `radioChatter` and others. A new boss touches about 17 files. The 8-boss OR-list is copied in at least 4 places.
- **Untestable randomness.** 743 `Math.random()` calls in `src/game`, with no deterministic replays.
- **`PlayerBullet` has 147 flat fields.** The fuse registry only covers fuse-end detonation for 6 kinds.
- **Mid-loop enemy splicing caused a freeze** (fixed in 0cf23ca with 15 `enemies.slice()` copies, one allocation per blast).
- **Parity risk.** `scripts/playtest.ts` `simulateStage` is a hand-written second copy of the engine loop, so balance results can drift silently from real gameplay.
- **Weak tooling.** No `strict`. ESLint only runs the Firestore plugin, and `npm run lint` is just `tsc`. A `react-hooks/exhaustive-deps` suppression in `useWinghoundEngine.ts:979` is enforced by nothing.
- **No tests** for `WinghoundEngine`, enemy behaviours, `waveModifiers`, `dealEnemyDamage`, death rewards, or any React hook. The main invariant suite lives inside `scripts/balance.ts` and isn't in CI.
- **React.**
  - `HangarModal` has 77 props and `CampaignMap` 76.
  - `useSortieLoadout.ts` (2,245 LOC, ~70 callbacks) uses a "reducer" that is really a generic setter.
  - Six modals each implement their own backdrop at z-30/40/50, and 5 separate Escape handlers exist.

## Refactors, in suggested PR order

Each step must leave `npm run lint`, `npm test`, `npm run build` and the trigger, mob and boss audits green.

### R6a: Wire ESLint (no strict yet). Low effort.
- Add `typescript-eslint` and `eslint-plugin-react-hooks` to `eslint.config.js`. Keep the Firestore plugin for rules files.
- Change the script to `"lint": "tsc --noEmit && eslint src scripts"`. Start with warnings and promote rules to errors gradually.
- Split `tsconfig.json` into `tsconfig.app.json` (src, DOM) and `tsconfig.scripts.json` (scripts, node). Drop `allowJs` if it's unused.

### R2: Deferred enemy removal. High value, low effort.
- Add `e.pendingRemoval`, and do a single `compactEnemies(world)` at the end of `update()` (`engine.ts` ~2012).
- Replace the 4 `splice`/`filter` removal sites in `engine.ts`, then delete the 15 defensive `enemies.slice()` copies in `ordnanceCombat.ts`.
- Keep the regression test from 0cf23ca (`__tests__/bulletBehaviors.test.ts`).

### R1: Enemy metadata into the archetype registry. High value, low-medium effort.
- Extend `EnemyArchetypeHandler` (`src/game/enemies/types.ts:75-116`) with:
  - `displayName`
  - `damageTakenMult?(e, world)`
  - `hpFloor?(e)`
  - `biome: 'sky'|'spider'|'magma'|'hell'|'void'|'light'|...`
  - `roleTier?: 1|2|3`
  - `spriteKey?`
- Add `isBossKind`, `getEnemyBiome` and `getEnemyRoleTier` to `enemyRegistry.ts`.
- **Import cycle risk.** `enemyRegistry` imports every handler. If `progression` or `radioChatter` would create cycles, put the static fields in a pure `enemies/enemyMeta.ts` table keyed by `EnemyKind`.
- Replace these call sites:
  - `engine.ts:3876-3907` (`resolveBossDisplayName`)
  - `progression.ts:387-420`
  - `radioChatter.ts:276` (delegate)
  - `ordnanceCombat.ts:702-761` (Maw/Solarius multipliers, Nyx floor) and `:4955/:5018/:5043`
  - the `unitAnimations.ts:426-600` biome lists
  - `onBossSpecialChatter`'s literal union, which should become a derived `BossKind`
- Add a test that every `isBoss` handler has `displayName` and `biome`.

### R7: Move the invariants into Vitest. High value, low-medium effort.
- Move `runInvariantAssertions` (`scripts/balance.ts:361-4141`) into `src/game/__tests__/invariants/*.test.ts`, grouped by system, so they run in CI. Keep `npm run balance` for reporting only.
- Extract `scripts/lib/` for arg parsing, `median` (duplicated 3 times) and markdown report helpers.

### R3: Seedable RNG. Medium-high value, medium effort, mechanical.
- Add `src/game/rng.ts` (mulberry32; move the version from `scripts/playtest.ts:254`).
- Use `world.rng` for **simulation**, and a separate `fxRng`/`Math.random` for purely visual randomness (`unitAnimations`, renderers).
- Migrate in this order: `lootSystem` → `engine` → `hazardsSystem` → `waveModifiers` → `ordnanceCombat` → `enemies/*`.
- After that, add an ESLint `no-restricted-properties` rule banning `Math.random` in `src/game` outside `rendering/` and `unitAnimations.ts`.

### R4: Decompose `engine.ts`. Medium-high value, medium effort. One PR per step.
1. `engine/hudSnapshot.ts`: a pure `buildHudSnapshot(world)` (from :3908-4134). Unit-test it.
2. `engine/deathRewards.ts`: `resolveEnemyDeath(world, e, ctx)` (from :3207-3617).
3. `engine/waveDirector.ts`: `setupWave` split into `resetWaveState`, `buildSpawnQueue`, `applyStageModifiers` and `applyBountyMutators`. **This is also where Brief 01's edge picker and spawn-warning pipeline belong.**
4. `engine/enemyUpdate.ts` (:2900-3205), plus `engine/playerUpdate.ts` (`updatePlayer` :2117-2388 and `damagePlayer` :3630-3874).
- Follow the existing free-function `(world, ctx)` style of `lootSystem` and `hazardsSystem`, with a small context object for callbacks (`spawnEnemy`, `emitHud`, `callbacks`).
- Split `createInitialWorldState` (`engineState.ts:1907-2387`) into `createPlayer`, `createBulletPools`, `createHazardState`, `createBountyState` and `createMawState`.

### R9: UI shell cleanups. Medium value, low effort. Unblocks Brief 04.
- `<ModalShell layer="modal|overlay|toast">` plus `useEscapeKey`; unify z-layers across the Hangar, Bazaar, End, FinalMaw, Settings and AirMail modals.
- `launchSandboxBoss(...)` to replace the 5 dev boss-fight callbacks in `App.tsx:345-475`.
- A `DevToolsContext` (and possibly a `LoadoutContext`) to cut the 76- and 77-prop interfaces on `CampaignMap` and `HangarModal`.
- Move `useTutorials` out of `App.tsx`, and `getLoadoutTelemetryMeta` into `telemetry.ts`.
- Split `ForgeWorkbench.tsx` into OrbPicker, TargetPicker and ForgePreview. Move `CartographicChartOverlay` (`DescentMapCanvas.tsx:131-362`) to its own file.

### R8: Split React state and hooks. Medium value, medium effort.
- Write `useSortieLoadout` domain logic as **pure** `(state, args) => state` functions in `src/hooks/loadout/` (inventory, forge, relics, maw, bounties, devCheats), wrapped by the hook. Unit-test them.
- `useWinghoundEngine`:
  - extract `buildEngineCallbacks(refs, setters)` from the ~490-line mount effect (:488-981);
  - extract `useGameHotkeys` and `useAdaptiveMusic`;
  - remove the exhaustive-deps suppression by using refs.

### R5: `PlayerBullet` payloads and a behaviour lifecycle. High value, high effort, high risk. Do it last, behind tests.
1. With no behaviour change, group the flat fields into nested per-system objects (`b.cryo`, `b.flak`, `b.napalm`, `b.mine`, `b.vortex`, `b.slag`, …). Reset them in `createDefaultPlayerBullet` / `resetPlayerBulletExperimentalFields` (as AGENTS.md requires).
2. Grow `BULLET_FUSE_HANDLERS` into `BULLET_BEHAVIORS[kind] = { onEmit, onTick, onHit, onExpire, render }`, keyed by an explicit `b.behavior` set in `emitCastNode`, replacing inference in `resolveBulletFuseKind`.
3. Split `renderPlayerBullets`, `emitCastNode` and `updatePlayerBullets` per behaviour.
- Gate every step with `npm run trigger-audit` and `npm run playtest:parity`. R3 (seeded RNG) makes before/after diffs exact.

### R6b: Ramp up strict mode. Medium value, ongoing.
- Enable `noImplicitAny`, then `strictNullChecks`, per folder (starting with `src/game/persistence`, `chainCompiler`, `defenseCompiler`). Track the remaining error budget in the PR description.

### R10: Lower priority.
- Palette constants for renderers (`entitiesRenderer`, `hazardsRenderer`, `ordnanceCombat`). Leave the procedural art in `sprites.ts`.
- Vite static asset imports to replace the `copy-unbundled-src-assets` plugin (`vite.config.ts:68`).
- Move root docs into `docs/` and add a README.
- Firestore emulator npm script.
- Move the dev kit builders out of `campaign.ts` (:1826, :2076) into `campaign/devKits.ts`.

### Longer term: one engine, not two
Make `scripts/playtest.ts` drive a headless `WinghoundEngine` (render-less mode), instead of its own `simulateStage` copy. That needs R3 and R4 first. After it, balance reports always reflect the real game.

## Tips

- **Behaviour-preserving PRs only.** If a refactor reveals a bug, fix it in a separate commit or PR with its own test.
- **Line numbers will drift.** Search by function name.
- **Order matters.** R2 and R1 are quick wins that reduce bug risk right away. R7 and R3 give you the safety net (deterministic tests) needed before R4 and R5.
- **Coordinate with Brief 01.** Do R4 step 3 (`waveDirector.ts`) before or with Brief 01, Phase 1, and do R1 before Brief 03, so new mobs put their logic in handlers.
- **Update `BACKLOG.md` §12** with the corrected numbers and mark items done as they land.
