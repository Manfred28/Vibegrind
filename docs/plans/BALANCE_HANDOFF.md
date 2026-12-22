# Balance Handoff

State as of `2026-12-22`, balance version `1.18.2`. Details and tables are in decisions [0013](../decisions/0013-forked-frames-branching-lanes.md) to [0017](../decisions/0017-pulse-relay-rating-and-fork-ratings.md).

## Where things stand

- **Checks**: 320 unit tests pass and balance is 62/62. The scenario audit reports 151 failures, unchanged throughout this work.
- **Done**: Overload on runaway payloads, fixed bounty levels, Hangar improvement suggestions, softer Void Tuxedo and Stalker, honest Endless rating labels, fork parity measured on whole stages, Pulse Relay rating fix.
- **Decisions already made by the owner**: strong builds winning about 90% is fine, instantly deleting the screen is not. No Pressure levels, no depth skipping, no hidden bounty scaling. No general Endless retune for now. Deliver work as a git bundle and do not push.

**How to read the numbers.** Live results come from automated pilots in the real game, not people. "Casual" pilots make only simple upgrades and dodge imperfectly. Samples are small, and the same save and seed can end differently, so treat gaps of a few flights as noise.

## What needs looking at

### 1. D-35, the current casual wall
Casual pilots cleared 9 of 36 attempts, and most died in waves 3–4 before the boss. Spider Weavers deal about a third of the damage. Weavers and Hook-Gargoyles are both durable, so more enemies stay alive at once.

| Guest enemies | Cleared | Reached the final wave |
|---|---|---|
| Gargoyles + Weavers (now) | 9/36 | 12/36 |
| Gargoyles + Skitters | 8/21 | 16/21 |
| Imps + Skitters | 11/21 | 14/21 |

- **Suggested change**: replace the Weavers with Skitters in `STRATUM_4_5_T2_PACKS` (`src/game/campaign.ts`). The owner has not decided yet.
- Lighter Weaver webs and splits did not help (3/11 vs 2/11). Neither did current-level Ace cubes (1/12 vs 2/12).
- After the swap, check D-36 to D-40. Casual pilots rarely got that far, so further walls are likely unseen. D-32 and D-40 also pair two durable enemies.

### 2. Defence does not keep up with Endless
- From D-25 to D-50, ideal Ace cubes gain about 1.33× effective HP (EHP) while enemy hits grow 1.61×.
- Pilots of every skill stayed near 3,500–4,000 EHP. Swapping every cube for a level-75 Ace one added only 4–15%.
- Defence tiers use fixed numbers (`DEFENSE_TIER_BANDS` in `src/game/defenseCompiler.ts`), so 4,000 EHP reads S+ at any depth.
- **Suggested order**: grade defence by depth first, since that changes no combat. Then scale cube stats with enemy damage above level 40, and re-fly casual and strong pilots.
- **Risk**: strong builds gain too, and they already clear most stages.

### 3. Ratings still read high in live boss fights
- For the builds flown live, rated boss damage was about 2.6× the live figure on Standard and 1.8–2.0× on forks. The simulator is much closer, so part of the gap is moving bosses and imperfect aim.
- `On Crit` chains fed by Napalm were rated about 2× their live boss damage (0014).
- The rating labels use win rates measured before the Pulse Relay fix. Re-measure them once the next rating change lands.

### 4. Forks against bosses
Forks clear stages about as fast as Standard, but dealt less live boss damage: Wishbone 0.84×, Trident 0.60×. Decide whether that is their intended weakness. If not, tune boss damage alone, because crowd clearing is already on par.

### 5. Smaller items
- **Stalker Hunts**: strong pilots now win 8 of 16 (5 of 16 before). Re-check with casual builds, which were not tested.
- **Siamese Snipers**: the largest damage source for casual pilots at D-26, D-29 and D-33 in the latest climbs. Not a wall by themselves.
- **Pocket Howitzer**: reached 0.39× of the best Standard boss recipe live (0014).
- **Casual gear stalls**: over a climb, casual module levels stayed at 65–69 while stage levels reached 78. Check whether drops and upgrades give casual players a clear way forward.

## Balance test improvements

In suggested order:

1. **Bring the live pilots into the repo.** They found the Tuxedo and D-35 walls and the false fork failure, none of which `npm run balance` could show. They currently exist only as loose scripts (`balance-pilot-scripts.tar.gz`, sent with this document). Start with one command that flies fixed saves and reports clears, wave reached and damage by source.
2. **Add a casual wall check.** Fly a few saved casual builds over D-25 to D-40 and flag any depth that clears far less often than its neighbours. Use at least 20 flights per depth, because 8 was too noisy to trust.
3. **Give every scenario pilot realistic aim.** The scripted pilot aims where the enemy is, not where it is going, so narrow guns can miss the same weaving enemy for a minute. This is fixed only for whole-stage runs (`aimLikePlayer` in `scripts/lib/scenarios.ts`). The boss, pack and armoured scenarios still have it. It may explain some of the 151 failures; that has not been tested.
4. **Sort the 151 scenario-audit failures.** The audit fails so often that a new problem would go unnoticed. After item 3, save the remaining failures as an accepted baseline and fail only on new ones.
5. **Compare ratings with simulated damage automatically.** Build random crates, tune them with the advisor, and flag any rating more than 2.5× the simulated figure. This would have caught the Pulse Relay error, which reached 22×. Test *advisor-tuned* builds, because tuning steers towards whatever is overrated.
6. **Track screen deletion.** Record enemy lifetime and the share killed within 0.1s of the first hit. Strong builds went from 20% to 6% after Overload, and casual builds sit at 6%. Suggested alarm: above 10% for strong builds.
7. **Test defence by depth.** Assert that EHP at D-25 and D-50 withstands a similar number of enemy hits. Existing defence checks stop at about level 50 and never compare Endless depths.
8. **Add enemy combinations to the simulator.** Its stages use plain stand-in enemies that do not attack, so they measure clear speed and never danger. Attacking guest pairs would make D-35-style problems visible without a browser.

### Pitfalls met along the way
- **Endless packs mislead.** They reward damage that real stages have no targets for.
- **Immortal targets hide `On Kill`.** Use mortal enemies for those chains.
- **Check that a variant really changed.** One D-35 comparison first ran two identical builds. Compare the built files before flying.
- **Check that a gate can fail.** Halving fork damage fails the new parity gate, which shows it still works.
- **Restore `BALANCE_REPORT.md`** after `npm run balance` unless the change is intended.

## Suggested next session
1. Decide on the D-35 swap, apply it, and fly casual pilots to D-40.
2. Grade defence by depth, then propose cube scaling with before and after flights.
3. Move the live pilots into the repo and add the casual wall check.
