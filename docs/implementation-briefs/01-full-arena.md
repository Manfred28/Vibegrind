# Brief 01: Full 360° Arena Conversion

## Goal

Convert Winghound's combat from a vertical-shmup layout inside a 16:9 box into a real **360° arena**:
- Barnaby starts in the centre.
- Enemies arrive from all four edges, with fair warnings.
- Regular enemies position relative to the player, not in a band near the top.
- Bosses can hit Barnaby wherever he is.

The world stays 1280×720 and 16:9.

## Why

- **Short vertical, long horizontal.** Today Barnaby starts at `y = 0.82·H` facing up and almost every enemy spawns at the top (`y ≈ -44…-115`). Downward fire crosses only ~590px, so reaction time is short. Meanwhile 1280px of width at 306 px/s makes sideways dodging trivial. Patterns end up either walls or non-threats. A 16:9 screen works badly as a vertical shmup and well as an arena.
- **The rest of the game already assumes an arena.** Mouse aim and auto-aim, 360° swarms, AoE zones, triggers and sprite rotation all point that way. Most enemy shots are already aimed at the player (~219 `angleToPlayer`/`computeLeadAngle`/`atan2` uses against ~169 bullet spawns). What keeps the game top-down is mainly spawn edge choice, hover bands near the top, and boss anchoring.

## Current state (surveyed; line numbers are approximate)

- **Plumbing already exists.**
  - `SpawnEdge = 'top'|'left'|'right'|'bottom'` (`src/game/engineState.ts:627`).
  - Spawn helper: `initStandardEdgeSpawn` (`src/game/enemies/shared.ts:195-228`), used by 17 archetypes.
  - The swarm modifier (`src/game/waveModifiers.ts:788-955`) already has 4-edge rotation, 0.9s edge chevrons (`renderUnderLayer`), and a 220px safe spawn point (`pickSafeSwarmSpawnPoint` :297-332). All of it is **generic but only used by swarm waves**.
- **The main edge switch.**
  - `engine.ts:1717-1721`: `modHandler.pickSpawnEdge`, then the swarm rotation, otherwise `'top'`.
  - Defaults: `spawnEnemy(edge='top')` :1834 and `next.edge ?? 'top'` :2783.
  - Maw waves use 50% top and 50% sides (:1307).
- **Grace and flanker logic.** `entryGraceTimer: edge !== 'top' ? 0.65 : 0` (:1970). `isFlanker = spawnEdge !== 'top'` (:2938). Top spawns are exempt.
- **Hover bands near the top.**
  - Roughly 12 per-archetype y-caps (`WORLD_H*0.42–0.58`): act1 :87/:615, act2 :802, act3 :113/:435/:671, act4 :828, endlessDarkVoid :112/:415/:810/:1175/:1497.
  - `initSpawn` `targetY` values of about 74–330 in every regular archetype.
  - `isFlanker` special-casing in act1/act2/act3/void.
- **Bugs with `'bottom'` spawns today.**
  - `eternalLightCelestials.ts` `initSpawn` ×3 (:50, :261, :449): bottom spawns appear mid-screen.
  - `endlessDarkSwarms.ts` ×2 (:31-72, :288): bottom is treated as top.
  - `initStandardEdgeSpawn` sends bottom spawns to `targetY = 240..410`, so they cross the whole screen to the top band.
- **Player.**
  - Start position `engine.ts:447-451` (`y = 0.82H`, aim `-PI/2`); `aimTargetY = 0.35H` (:476, engineState :2180).
  - Idle auto-aim faces up (`inputController.ts:289-295`).
- **Bosses (8).**
  - All spawn top-centre (`y≈-96..-115`) and patrol around `desiredY ≈ 146–152`.
  - Gated by `e.y < 60`.
  - Face `PI/2` with prow offsets at `+y`.
  - **Aim is clamped to the lower half** in 6 places: act1 :972, act2 :1176/:1287, act4 :1258, vault :210, Nyx lanes void :2019/:2218-2225.
  - Downward curtains and gap lanes are centred on `PI/2`: act1 :933/:1218, act3 :1172, act4 :1382, vault :150, act2 :1343, Nyx :1747.
- **Arena bounds.**
  - Spawn helpers and most enemy clamps use `WORLD_W/H`, not `world.arenaBounds`. That was hidden with top-only spawns and breaks with four edges.
  - `canyon_corridor` / `crushing_depth`: side spawns come through the walls.
  - `low_ceiling`: top and bottom spawns come through the ceiling and floor.
  - `high_altitude` (0.8 zoom): `x=-38` / `y=-44` is *inside* the visible area, so enemies pop in.
- **Hazards.** Mostly already 360°: beams, Maw rails, sweep squalls, hooks, vortex. The EMP squall always sweeps top→down (`engine.ts:2459`).

## Plan (separate PRs, in this order)

### Phase 1: Spawning and positioning core (biggest payoff)

1. **Move edge warnings into the engine.** Move the swarm modifier's `onQueuePop` deferral, edge chevrons and safe-point picking into the engine spawner, so **every** edge spawn (including top) gets:
   - a ~0.9s chevron warning,
   - the 220px buffer,
   - entry grace.

   The swarm modifier then only chooses *how many and which edges*.
2. **Make spawn and clamp helpers use `arenaBounds`.** Spawn just outside the *visible* rect, which accounts for `cameraZoom`. Never spawn through canyon or ceiling walls: pick a valid open edge, or enter at the wall gap.
3. **Add an edge picker with weights by stage.** Example: Act 1 opens at roughly 55/15/15/15 top/left/right/bottom and moves toward even weights by Act 3. Also avoid spawning from the edge the player is hugging (within ~180px) unless the wave intends a pincer. Use it in `setupWave`, the defaults (:1834, :2783), Maw :1307 and Hold-the-Line (`waveModifiers.ts:359, 434-442`).
4. **Add a standoff target relative to the player.** Add a shared helper (for example `pickStandoffPoint(world, e, minR, maxR)` in `enemies/shared.ts`) that returns a point on a ring around the player, biased toward the enemy's entry side and clamped to `arenaBounds`.
   - Replace the top-band `targetY` and retarget values with it.
   - Delete the ~12 y-caps and the `isFlanker` split.
   - Make grace universal (or scale it by distance to the player).
5. **Player.**
   - Start at the arena centre.
   - Idle aim: keep the last angle, or face the nearest active warning.
   - Spawn angles and `telegraphAngle` (`engine.ts:1937, :1947`) should face the player.
   - Calico Bomber facing (act1 :401) should follow its velocity or the player.
6. **Fix the `'bottom'` bugs** in celestials and swarms.
7. **Background.** The canyon backdrop scrolls vertically ("forward flight", `arenaRenderer.ts:833-978`), which implies a direction. Switch to a slow drift or a static background in arena mode.
8. **HUD safe zones.** Enemies entering at the top-left (hull), bottom-left (weapon strip) or top-centre (briefing banner) are hidden behind HUD. Either keep spawn points clear of those rects, or fade HUD panels when a unit or bullet is under them.

### Phase 2: Bosses

**Recommended default:** keep bosses as set pieces anchored at the top **for now**, but:
- remove the lower-half aim clamps, so the boss can target a player beside or above it;
- add a fallback attack when the player sits above the boss's y-position (for example a short-range radial pulse or a re-anchoring glide), so "hide behind the boss" isn't a cheese spot.

Then, boss by boss, convert to an **anchor that roams or orbits the arena**. Pick a new anchor every N seconds or per phase, and rotate curtain and gap lanes to `angleToPlayer` instead of `PI/2`. Nyx and Charybdis are good first candidates, since their hazards are already mostly 360°.

> **Open decision for the owner:** confirm "top-anchored now, roaming per boss later" versus "roaming for every boss in one pass". The first is recommended.

### Phase 3: Remaining enemies with vertical concepts

These need an actual redesign, not a constant change:
- **spider_fang `rappel_drop`.** It is vertical by concept. Rappel from the nearest edge toward the player along the edge's normal.
- **void_mite bank-back and void_locust horizontal ribbons.** Have ribbons cross the arena along random axes.
- **Hold-the-Line beacon.** Place it near the centre and spawn from the edges nearest the beacon.
- **Treasure cat.** Fly across a random axis.
- **EMP squall.** Randomise axis and sign.
- **Bounty rival.** Escape via the nearest edge.

### Phase 4: Mobile

Phones held upright letterbox 1280×720 to a ~0.3 scale, so the hitbox and bullets become a few pixels wide.
- During a sortie on touch devices, show a "rotate to landscape" overlay and pause until rotated. Menus already have a portrait layout; keep it.
- Check touch-stick placement against the new spawn edges.

## Tips for the implementer

- **The cheapest win is mechanical.** Once `pickStandoffPoint` and engine-level edge warnings exist, most per-archetype edits are just "delete the y-cap, call the helper".
- **Keep the 220px buffer and warnings generic.** Off-screen and behind-the-player spawns are the main fairness risk in a 360° arena. Never spawn a firing enemy closer than the buffer, or before its warning has shown.
- **Check whether "aimed" shots are actually aimed.** Grep each archetype's fire code for fixed `Math.PI / 2` (or `PI*0.5`) angles. Those are downward volleys and need converting.
- **Use the dev tools.** Settings → Dev & Sandbox has "Jump Act N", "Dark D-N" and boss fights for quick visual checks per biome. Test `canyon_corridor`, `low_ceiling`, `high_altitude` and `crushing_depth` specifically.
- **Tests.** `__tests__/mawRework.test.ts:22` and `solariusRework.test.ts:17` build bosses with `edge:'top'`. Keep those working.
- **Balance.** Damage intake will probably rise (attacks from behind). Before touching enemy damage, run `npm run balance`, `npm run mob-audit` and `npm run playtest:parity`. Prefer longer warnings or grace over lower damage. ARPG soak is intended (see README), but surprise hits from off-screen are not.
- **Doc drift.** Update `DESIGN_BIBLE.md` §3.1 / §3.3 (layer order, 360° entry warnings) and the "drawn facing UP" notes once you're done.
- **Refactor synergy (Brief 05).** This work touches `setupWave` (615 lines). Extracting `engine/waveDirector.ts` first, or as part of Phase 1, makes the edge picker and warning pipeline far easier to place.

## Done when

- Standard campaign waves spawn from all four edges, with a warning on every edge spawn and no pop-ins under any `arenaBounds` profile.
- No regular enemy is hard-capped to the top half.
- Every boss can target the player from any angle.
- The player starts at the centre.
- Phone sorties require landscape.
- All verification scripts pass, and the boss and mob audits show no new outliers.
