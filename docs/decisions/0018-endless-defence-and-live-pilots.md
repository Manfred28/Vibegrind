# 0018 — Endless Defence Scaling, D-35 Guests and the Live Pilot Audit

## Metadata
- **Date**: `2026-12-22`
- **Game/Balance Version**: `1.18.3`
- **Status**: `Accepted`
- **Affected Files**: `src/game/campaign.ts`, `src/game/defenseCatalog.ts`, `src/game/defenseCompiler.ts`, `scripts/pilotAudit.ts`, `scripts/lib/livePilot.ts`, `scripts/lib/pilotLoadouts.ts`, `scripts/lib/pilotGates.ts`, `scripts/lib/parallel.ts`, `scripts/lib/forkedParity.ts`, `scripts/balance.ts`, `scripts/scenarioAudit.ts`

## Context & Observed Data
- Casual pilots walled at D-35 (0016). Browser flights were too slow to test fixes: 12 per variant could not separate a real change from noise.
- The engine can now run without a browser, so a stage takes about half a second. On the same saves the new pilot clears about as often as the browser one (D-28 25% vs 6/16, D-30 80% vs 7/8, D-33 60% vs 9/12, D-35 15% vs 10/44, D-38 20% vs 1/4). It takes 8–17% more damage, so it is slightly pessimistic.
- **D-35 was a wall because of its guests.** Casual pilots cleared 8% there and 51% on the depths around it. D-45 uses the same guests and held strong pilots to 45%.
- **D-39 and D-40 are lost with any guests, even none** (11% and 0%). Old gear is the cause: raising the same builds' items to the stage's level, with enemies unchanged, clears D-38 100% and D-40 71%.
- Cube stats grew 1.6% per level in Endless Dark while enemy damage grew 1.9%.

## Decision
- **D-35 and D-45 guests**: Spider Skitters replace Spider Weavers beside the Hook-Gargoyles.
- **Cube stats** (main stat and affixes) gain enough extra per level above 40 to match enemy damage growth: +8% at level 65, +17% at level 90, constant above that. Campaign cubes do not change.
- **Defence tiers** divide effective HP by enemy damage growth since D-1, so a grade means the same at every Endless depth. Only audits show these tiers.
- **`npm run pilot-audit`**: eight recorded pilots (four casual, four strong) fly Endless Dark in the real engine. It fails on a lone casual wall (30 points below nearby depths), on strong builds deleting the screen (13% of enemies dead within 0.1s of the first hit; 9% today), and on engine errors.
- **`npm run balance`** also fails if the Hangar shows more than 3x the simulated boss DPS on any advisor-tuned crate.
- **`npm run scenario-audit`** compares with an accepted list of its 151 standing failures and fails only on new or clearly worse ones.

## Results
Same pilots and seeds, before → after both gameplay changes:

| Pilots | Cleared before | Cleared after |
|---|---|---|
| Casual, D-25 to D-40 | 325/640 | 421/640 |
| Casual, D-35 only | 3/40 | 17/40 |
| Strong, D-25 to D-50 | 97/120 | 106/120 |
| Strong, D-45 only | 9/20 | 15/20 |

- Ideal current-level Ace cubes now keep more than 92% of their hits-to-die from D-25 to D-50 (86% before).
- **Correction to 0016**: better cubes do help. That test had 12 flights per side.

## Checked and left alone
- **Forks against bosses**: over 144 flights per frame with same-crate builds, Wishbone deals 0.98× and Trident 0.91× of Standard's boss damage. The 0.84×/0.60× in 0016 came from overrated Standard builds.
- **Pocket Howitzer**: 1.16× Standard's boss damage and 104 clears against 85 (of 108). The 0.39× in 0014 compared it with one best-case recipe.
- **Rating labels**: ratings below 0.92 clear 6%, 0.92–2.8 about 72%, 2.8 and up 96–100%. The labels still fit.
- **Stalker Hunts**: casual pilots win 36% (26/72), strong ones 75%. Harder than a normal stage, which suits an optional contract.
- **Realistic aim in the scenario audit**: tried, and the failures went from 151 to 152, so the aim was not their cause.

## Rejected Alternatives
- **Softening D-36 to D-40 enemies**: they are fair for gear of their own level.
- **Rescaling cubes already in a save**: it needs a save version bump. Old cubes pick up the new curve when tempered or infused.

## Verification & Revisit Triggers
- The new gates were tested by breaking things: undoing the 0017 fix fails the rating gate (4.29x), undoing the cube scaling fails the defence test (0.86), and raising Napalm damage by half gives the scenario audit 18 new failures.
- **Limits of the pilot audit**: casual gear is recorded only up to D-35, so D-36 to D-40 look harder than they are for a player who keeps finding upgrades. Recorded cubes are rebuilt on the new curve; a real save has old ones for a while.
- **Revisit** when item or enemy scaling changes, or when players get a dependable way to raise item levels.
