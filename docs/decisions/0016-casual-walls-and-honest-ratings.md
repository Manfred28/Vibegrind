# 0016 — Casual Walls, Endless Rating Labels and Stage-Based Fork Parity

## Metadata
- **Date**: `2026-12-22`
- **Game/Balance Version**: `1.18.1`
- **Status**: `Accepted`
- **Affected Files**: `src/game/defenseCompiler.ts`, `src/game/enemies/endlessDarkVoid.ts`, `src/game/engine.ts`, `src/game/campaign.ts`, `src/game/balanceAnalyzer.ts`, `src/game/chainReadout.ts`, `scripts/lib/forkedParity.ts`, `scripts/lib/scenarios.ts`, `scripts/lib/metrics.ts`, `scripts/balance.ts`, `scripts/scenarioAudit.ts`

## Context & Observed Data
- **Casual pilots hit walls, not a slope.** They lost 24 of 30 attempts at D-28, D-33 and D-38, against 25 of 50 on the depths between. Those three share a rotation slot led by the Void Tuxedo, which dealt 41–47% of all damage taken there. Its three mid-dash slashes hit as hard as its telegraphed finishing lance.
- **Stalker Hunts** put a boss in every wave, including the first. It dealt 45–70% of the damage in lost hunts.
- **"Depth Ready" was not ready.** It started at a rating of 0.92×, where casual pilots cleared 16 of 28 ordinary stages.
- **The Forked Frame gate failed on a fight that does not exist.** It scored an endless pack of instantly replaced enemies. Real stages send about 100 enemies at a fixed pace, so damage beyond what kills them on arrival is worth little.

## Decision
- **Void Tuxedo**: mid-dash slashes use a new light attack, `void_slash` (13 base damage, was 29 heavy). The finishing lance is unchanged.
- **Stalker Hunt**: the stalker first appears in wave 2 and attacks as if 15 levels lower (about 25% less damage). Its HP and the contract's loot are unchanged.
- **Endless rating labels**: the letters and thresholds stay; only the words change.

| Rating | Label | Cleared, ordinary stages |
|---|---|---|
| 0.92–1.35 (B) | Risky | 16/28 |
| 1.35–2.8 (A, S) | Contested | 24/38 |
| 2.8–5 (S+) | Depth Ready | 38/47 |
| 5 and up (S+) | Overkill | 139/146 |

- **Forked parity gate**: every frame gets the same six random crates, tuned by the Hangar's own build advisor, then flies whole stages (5 waves of 20, then a boss) at 1× and 2× enemy HP. The median ratio of stage times must be 0.85–1.10. Boss DPS is printed but not gated.
- **Endless B-tier presets**: Soul-Shard Lance is Brass from 8 slots up, which brings the presets back into their rating band.

## Reasoning & Trade-offs
- The Tuxedo keeps its threat in the move the player can read. Nothing else in Endless was retuned.
- **The new gate matches the real game.** The same 24 builds per frame, flown live: Wishbone killed at 0.99× the speed of Standard and Trident at 0.92×. The simulator says 0.98× and 0.94×.
- It still catches a weak fork: halving both forks' damage fails it at both item levels.
- The simulated pilot leads its target with a slight wobble. Without that, narrow guns missed the same weaving enemy for a minute and forks looked 15–30% better than Standard.

## Rejected Alternatives
- **Buffing Trident and Wishbone** to pass the old gate: they already clear stages about as fast as Standard.
- **Widening the old gate**: it would still measure the wrong thing.
- **Lowering Endless enemy damage overall**: the walls came from one enemy.

## Verification & Revisit Triggers
- **Same saves and seeds, casual pilots, before → after:**

| Stage | Cleared before | Cleared after | Damage taken per minute |
|---|---|---|---|
| D-28 | 0/16 | 6/16 | 2391 → 1862 |
| D-33 | 6/12 | 9/12 | 2311 → 1838 |
| D-38 | 0/4 | 1/4 | 2388 → 1982 |
| D-30 (no Tuxedo) | 4/8 | 7/8 | 1920 → 1760 |
| D-35 (no Tuxedo) | 3/8 | 1/8 | 2358 → 2336 |
| Stalker Hunts, strong pilots | 5/16 | 8/16 | 2946 → 2408 |

- D-30 and D-35 were not changed. Their swings show how much noise 8 flights carry.
- **Full casual climbs from D-25**: three new climbs got through D-28 in 3 of 4 attempts (4 of 14 before) and D-33 in 3 of 10 (2 of 11 before). All three then walled at D-35 (0 of 15). The four earlier climbs walled at D-30, D-33, D-35 and D-38, so walls moved but casual pilots do not yet get much deeper.
- **D-35 is the next wall and is not fixed.** Two things were tested there and did not help: lighter Tier-2 Weaver webs and splits (3/11 cleared vs 2/11, not shipped), and replacing every defence cube with a level-75 Ace one (1/12 vs 2/12). The cube swap raised effective HP by only 4–15%.
- **Balance audit** 62/62 (60/62 before).
- **Defence does not keep up.** Ideal current-level Ace cubes gain about 1.33× effective HP from D-25 to D-50 while enemy hits grow 1.61×. Pilots of every skill stayed near 3,500–4,000. Defence tiers use fixed numbers, so about 4,000 reads S+ at any depth. Left for a separate decision.
- **Known gaps**: Trident still deals only 0.60× and Wishbone 0.84× of Standard's boss damage in live flights. The Hangar rated forks at about 0.4× of a comparable Standard build; 0017 traces this to overrated Standard builds.
- **Revisit** when frame efficiency or stem length changes, when Endless wave sizes or pacing change, or when defence is reworked.
