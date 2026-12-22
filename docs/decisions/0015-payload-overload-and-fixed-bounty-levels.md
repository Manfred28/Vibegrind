# 0015 — Payload Overload, Fixed Bounty Levels and the Build Advisor

## Metadata
- **Date**: `2026-12-22`
- **Game/Balance Version**: `1.18.0`
- **Status**: `Accepted`
- **Affected Files**: `src/game/chainCompiler.ts`, `src/game/bounties.ts`, `src/game/buildAdvisor.ts`, `src/game/warrantBoard.ts`, `src/components/HangarModal.tsx`, `src/components/hangar/OrdnanceChainBench.tsx`, `src/components/WarrantBoardModal.tsx`, `scripts/balance.ts`

## Context & Observed Data
- **No middle ground.** Endless Dark flights by automated pilots won 0/12 below a rating of 0.8× and 77/77 above 8×. The same gear cleared a stage 6/6 with a tuned chain and 0/18 with random valid ones.
- **Cause.** Modules in a triggered payload all multiply each other: carrier shots, payload shots, damage, crit, fork splinters and "vs Burning". Each is about 1.3–1.8×. Strong payloads reached a combined 25–61×, ordinary ones 2–16×.
- **The old brake was too small.** The cross-block multicast damper removed 8–12%, only when both sides had a multicast.
- **Hidden bounty scaling.** Enemy level moved from −22 to +15 around the frontier depending on the player's build and defence, and was not shown. Improving a build made bounties harder.

## Decision
- **Overload.** A triggered payload's combined boost works in full up to `12`. Above that, the total grows as `12 × (boost / 12)^0.3`. It replaces the cross-block damper. Shots straight from the barrel are never affected.
- **"vs Burning"** follows the same curve, softened separately so a target that is not burning is hit just as hard.
- **Dreadnought Ten-Bore** payloads overload 1.5× later. Deep stacks are its whole identity.
- **Bounties** use fixed offsets from the frontier: enemy level `+2`, enemy attack `+0`, loot up to `+5`, finale chase `+3..+8`. Maw Overclock bonuses and the pillar ceilings are unchanged. Every offer and active contract shows its enemy level and loot range. For Act and Endless Dark contracts the frontier is still the deepest unlocked depth, so an accepted contract rises as the player unlocks more depth.
- **Build advisor.** The Hangar offers "Suggest an improvement" only when a move with owned gear raises the rating by at least 8%. It tries single moves first, then pairs. It follows the Build & Farming Guidance setting.

## Reasoning & Trade-offs
- The softened total always rises with the boost, so adding a module that raises it never lowers the payload's damage per volley.
- Three limits set the numbers: a 7-socket trigger chain must beat a barrel-only stack by 1.1× (0001), specialised frames must stay within 1.10–1.45× of Standard (0014), and the strongest builds must come down. Threshold 6 with exponent 0.5 failed the first two.
- The advisor uses the rating, so it shares the rating's known gaps (0014).

## Rejected Alternatives
- **A steeper penalty on multicasts before the trigger**: made Triple Fan break-even there, while the strongest build stayed at 13.6×.
- **Lower trigger damage overall, or more cast-time drag**: hit ordinary chains as hard as runaway ones.
- **A separate cap on stacked Thermal Overpressure**: also weakened barrel shots and single high-level copies.
- **Player-chosen difficulty levels**: another system with little reward behind it.

## Verification & Revisit Triggers
- **Same pilots and seeds, before → after, D-25 to D-50.** Two expert and two typical pilots, regular stages only. One flight per pilot, so small differences are noise.

| | Before | After |
|---|---|---|
| Median rating, Expert 1 / Expert 2 | 20.0× / 11.5× | 6.3× / 7.1× |
| Median rating, Typical 1 / Typical 2 | 9.3× / 5.6× | 6.8× / 4.5× |
| Cleared, D-25..40 | 64/68 | 64/65 |
| Cleared, D-41..50 | 40/43 | 40/52 |
| Clears at 100% hull | 60/104 | 26/104 |
| Clears at 100% hull, D-41..50 | 19/40 | 3/40 |
| Bounties won | 15/23 | 14/23 |

- All four still reached D-50. The two casual pilots walled at D-33 and D-35 (D-30 and D-38 before): no clear change.
- **Balance audit** 60/62, the same two failures as before (Endless B-tier presets, Forked Frame parity). Scenario audit has the same 151 findings.
- **Known gaps**: a rating of 5–8× still wins 85% of flights, and 0.8–1.25× ("Depth Ready") only 6/16. Stalker Hunt bounties won 2/6 for the strong pilots.
- **Revisit** when a trigger, multicast or crit module changes, or when Endless Dark enemy scaling is retuned around the new ceiling.
