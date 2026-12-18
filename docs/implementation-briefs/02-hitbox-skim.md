# Brief 02: Hitbox Tightening + Near-Miss "Skim" Feedback

## Goal

Make Barnaby's hitbox modestly smaller and **easy to predict**, **without** the problem seen in earlier attempts where bullets visibly pass through the painted plane and it looks like a bug. Solve that perception with cosmetic near-miss feedback, not a new mechanic.

## Why

- **Current hitbox** (`src/game/engineState.ts:87-90`, `distToPlayerHitbox` :124-150):
  - a fuselage core of radius **10.8px**;
  - plus a wing capsule with half-span **19.5px** and radius **5.8px**.

  Wingtip reach is about 25px from centre, so the target is about 50px wide on a 70px sprite (`entitiesRenderer.ts:465`, `drawW = 70`). The capsule rotates with `aimAngle` because the sprite does, so hitbox and art stay aligned.
- **Doc drift.** `DESIGN_BIBLE.md` §2.3 / §3.3 still promise an "honest 9.5px Focus core". Focus mode was cut, and the real hitbox is far bigger.
- **Why it matters more now.** With the 360° arena (Brief 01), bullets come from every angle. A wide wing capsule makes side-on hits feel unfair.
- **Why the earlier tiny hitbox failed.** It wasn't the size itself. Bullets crossed the sprite with *zero feedback*, so the player's eye read "the bullet went through me" instead of "I dodged that".

## Decisions already made

- No Focus mode and no graze **mechanic** (no new resource to parse). The skim feedback is purely cosmetic.
- The hit-soak ARPG layer stays. This change is about feel and predictability, not lethality.

## Plan

1. **Shrink, but keep the body shape.** Starting points to playtest:
   - Core: 10.8 → **~8px** (the dog's torso).
   - Wing capsule: half-span 19.5 → **~12px**, radius 5.8 → **~4px** (inner wing roots only).
   - Wingtip reach: about 25px → about 16px (under half the sprite's half-width).

   Keep it rotating with the sprite, since art and hitbox should agree. Expose the values as named constants and update `DESIGN_BIBLE.md`.
2. **Near-miss skim feedback (cosmetic).** When an enemy bullet's circle overlaps the **visual sprite bounds** (approximate with a ~30px circle, or the current composite shape) but **misses the hitbox**, once per bullet:
   - draw a small spark or streak at the closest point on the wing ("zip");
   - optionally show a 1–2 frame wing flutter or flicker on that side;
   - optionally play a very quiet procedural "whff" through `soundEngine`, rate-limited to about 6 per second in total.
   - Mark the bullet (`skimmed = true`) so it fires once. Put the flag in the pooled enemy-bullet defaults so the pool reset clears it.

   This makes the overlap read as a dodge.
3. **Optional visual toggle.** Add "Show hitbox core" to `VisualClarityControls` (persist it via `useSettings()`, see AGENTS.md). It draws a subtle dot or ring at the core. Off by default.
4. **Hazards.** `hazardsSystem.ts` uses `PLAYER_HITBOX_RADIUS` directly in about 10 places, with various multipliers (`*0.5`, `*0.6`, `+13`). Check each one after the change. Beams, rings and squalls should still feel right. Some may need their own local tolerance constant instead of inheriting the smaller core.

## Tips

- Find where enemy bullets test against the player (`distToPlayerHitbox`, `segmentHitsPlayerHitbox`). Add the skim check in the same loop, so it costs one extra distance comparison against a bigger radius.
- Rendering goes in the effects or particles layer (layer 9 in `DESIGN_BIBLE.md` §3.1), so it never hides enemy bullets.
- **Balance impact.** A smaller hitbox means fewer hits taken, and the game is balanced around chip damage. Before and after, run `npm run balance` and `npm run playtest:parity`, and compare `stageHitsTaken`/damage-taken telemetry. If intake drops a lot, compensate with bullet density or speed on specific patterns, not global enemy damage. Get a feel playtest first.
- Expect bullets of different radii: the skim test should use `bulletRadius + spriteRadius`.
- Do this before or alongside Brief 01 so arena tuning happens on the final hitbox.

## Done when

- Hitbox constants are smaller and documented.
- Bullets crossing the outer wings produce visible (optionally audible) skim feedback once each.
- The hazard tolerances have been reviewed.
- The design bible matches the code.
- Verification passes, and balance or playtest deltas are noted in the PR.
