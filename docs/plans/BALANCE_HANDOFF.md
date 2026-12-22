# Balance Handoff

State as of `2026-12-22`, balance version `1.18.3`. Evidence is in decisions [0013](../decisions/0013-forked-frames-branching-lanes.md) to [0018](../decisions/0018-endless-defence-and-live-pilots.md).

**Owner's decisions so far**: strong builds winning about 90% is fine, instantly deleting the screen is not. No Pressure levels, depth skipping or hidden bounty scaling. No general Endless enemy retune.

## What needs looking at

### 1. Casual gear has no dependable way to keep up
This is the main cause of the remaining deep casual walls.

- Over a climb, casual module levels stay at 65–69 while stages reach level 78.
- Brass Scrip can only be spent when a Gilded Baron happens to appear. Casual pilots held about 31,000 unspent by D-35, strong ones about 100,000 by D-50.
- With every item raised to the stage's level and nothing else changed, the same casual builds went from 21% to 100% at D-38 and from 0% to 71% at D-40 (24 flights each).
- **Suggestion**: let players pay scrip in the Forge to raise an item's level, up to the deepest stage they have cleared. `applyInfusionToModule`, `applyInfusionToCube` and `applyInfusionToWeapon` in `src/game/craftOrbs.ts` already do the levelling. **Needs the owner's decision**, because it is a new economy feature.
- **Risk**: strong builds would use it too. Check their clears and the instant-kill share.

### 2. Smaller items
- **D-35** is still harder than its neighbours for casual pilots (43% against 70–88%), though no longer a wall.
- **D-50** is the hardest stage for strong pilots (60%). It is the last Endless Dark stage, so this may be right.
- **Forks at D-50** cleared 26 and 30 of 48 against 37 for Standard. Watch, but do not tune on this alone.

## Balance test improvements

1. **Record casual gear past D-35.** The audit reuses D-35 gear for D-36 to D-40. A headless climb with real drops would fix that; the drop and shop logic currently lives in React hooks.
2. **Fix how the scenario audit scores triggers and multicasts.** It compares each module with the median of its kind. The median trigger barely fires in some scenarios, so working triggers score up to 45×. Many of the 151 accepted failures come from this.
3. **Fly bounties by default.** `npm run pilot-audit -- --bounty stalker_hunt` works for any contract type, but only Stalker Hunts have been measured.
4. **Run the pilot audit in CI.** `deploy.yml` runs lint, tests and the build, but no audits. The pilot audit takes about 1.5 minutes on four cores.

## Working with the pilot audit

```bash
npm run pilot-audit -- --out before.json
```

Change the game, then:

```bash
npm run pilot-audit -- --compare before.json
```

- Use `--group casual --depths 33-37 --flights 25` to zoom in. Fewer than 40 flights per depth is mostly noise.
- Depths a change does not touch must come out identical. If they move, something else changed.
- **Restore `BALANCE_REPORT.md`** after `npm run balance` unless the change is intended.
- **Check that a new gate can fail** by breaking the thing it guards.
