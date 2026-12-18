# Brief 03: Enemy Attack Differentiation (360°-Native Patterns)

## Goal

Replace repeated attacks (mainly the "projectile splits into N fragments" `split_orb` family) with distinct patterns, each of which **creates a decision for the player** in a 360° arena. Treat this as an **iterative, multi-PR track**: one mob per PR, playtest, adjust. It won't be right on the first pass, and that's expected.

**Prioritise this above other queued content.** It corresponds to `BACKLOG.md` §9, "Enemy Roster Mechanic Differentiation Workshop".

## Why

- `split_orb` is reused across **4 Tier-1 regular mobs**: `calico_bomber`, `spider_fang`, `magma_tortie`, `void_maine_coon`, plus Tier-2 and Miniboss escalations. `scripts/mobAudit.ts` and `ENEMY_ROSTER_AUDIT.md` already flag this under the "Split-Bullet Family Rule".
- Uniform radial rings mostly add clutter. In a 360° arena, clutter from every direction becomes unreadable fast, while patterns that use **geometry** (walls, lanes, tethers, facing) become interesting.

## Depends on

Brief 01, Phase 1 (enemies position relative to the player, `arenaBounds`-aware helpers). New patterns should be designed for the arena from the start.

## Candidate patterns, ranked by how well they fit an arena

1. **Ricochet wall-saws.** A heavy disc fired at a shallow angle that bounces once off the arena walls, with a wall-glint telegraph. A 4-walled arena makes this naturally interesting. Respect `arenaBounds` (canyon walls count as walls).
2. **Orbiting shield-bearer escort.** A heavy unit with rotating brass plates that block frontal shots from one quadrant. In an arena you can actually flank, which rewards movement and piercing or AoE builds.
3. **Tethered conduit pair.** Two squadmates spark a damaging lane between them while in formation. Kill one to break it. Builds in a focus-fire decision.
4. **Delayed tripwire / laser lattice.** Two anchor pylons link with a telegraphed beam after about 0.7s, carving the arena into zones. Reuse `BossBeamHazard`-style segments (already orientation-agnostic).
5. **Pulse-ring mines.** A floating mine emits one hollow ring with a notched gap, and you dodge through the notch. One clean read instead of 6 stray bullets.
6. **Braking boomerang sickles.** Projectiles that brake, glint, and curve back toward where the enemy launched them. Teaches depth awareness.

## Plan

1. **Pick the first target.** `calico_bomber` is the earliest and most-seen splitter. Give it ricochet wall-saws, or replace its twin yarn-bomb split with pulse-ring mines.
2. **One mob per PR.** Each PR includes:
   - the behaviour inside the archetype handler (`src/game/enemies/*.ts`);
   - a telegraph that follows `DESIGN_BIBLE.md` §3.3 (fair windup, enemy danger hues from §2.3);
   - a new hazard registered in `HAZARD_REGISTRY` (`src/game/engine/hazardRegistry.ts`) if it creates a persistent object;
   - a mob-audit update so the attack family is tagged and the Split-Bullet rule clears for that mob;
   - a short playtest note in the PR: is it readable, fair from all angles, and how does damage intake compare.
3. **Order after that:** `magma_tortie` → `void_maine_coon` → `spider_fang` (fold this into its rappel redesign from Brief 01, Phase 3). Then T2 and Miniboss escalations reuse the new families with harder parameters, instead of "more fragments".

## Design rules for every new pattern

- **One clear read per attack.** If explaining how to dodge it takes more than one sentence, simplify.
- **Directional fairness.** Shots and telegraphs that start off-screen or behind the player need extra windup or an edge cue. Never fire a lane through the player's position without a telegraph.
- **Vary within the family.** Change the trigger condition (proximity, timer, wall impact, crossing the player's axis), the geometry and the speed profile, not just the count.
- **No bullet-count inflation for difficulty.** Scale by tempo, telegraph length, combinations and elite modifiers.
- **Performance.** New pooled objects should follow the existing pool patterns. Don't allocate per frame.

## Tips

- Run `npm run mob-audit` before you start to get the current similarity baseline, and after each PR.
- Dev tools (Settings → Dev & Sandbox → Jump Act) let you see each biome's roster quickly.
- Reuse geometry helpers in `engineState.ts` (`segmentHitsPlayerHitbox`, `distToPlayerHitbox`) for player collision.
- Wall bounce: reflect against `world.arenaBounds`, not `WORLD_W/H`.
- **Refactor synergy (Brief 05, R1).** Behaviour hooks on `EnemyArchetypeHandler` make per-mob special cases much cheaper. Avoid adding new `kind === '...'` checks in `engine.ts` or `ordnanceCombat.ts`; put logic in the handler.

## Done when (first iteration)

- At least 2 of the 4 regular splitters have a distinct, arena-native attack.
- The mob audit shows reduced attack-family overlap.
- Playtest notes are captured.
- Remaining mobs are listed as follow-ups in `BACKLOG.md` §9 with the pattern assigned.
