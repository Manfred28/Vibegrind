# 0014 — Live-Calibrated Build Ratings and Calico Snare Pacing

## Metadata
- **Date**: `2026-12-22`
- **Game/Balance Version**: `1.17.1`
- **Status**: `Accepted`
- **Affected Files**: `src/game/balanceAnalyzer.ts`, `src/game/enemies/act1SkyArmada.ts`, `src/game/playtestTypes.ts`, `src/game/ordnanceCombat.ts`, `src/game/engineState.ts`, `scripts/balance.ts`, HUD strip and tutorial tip

## Context & Observed Data
Automated pilots flew the production build in a browser, D-25 to D-50.

- **Rating far above live output.** A Nova + Napalm → `Pulse Relay` → Sky-Mine build was rated 63.8k boss DPS and dealt 4.3k. The ring volley threw most Napalm pools off target, and only about 29% of Pulse-released mines landed (they must arm, and only 18 can be live). The same mines behind `On Hit`, `On Crit` or `On Expire` landed about 100%.
- **Calico Bombers.** For a mid-power D-28 save, Yarn-Snare rings were the largest damage source (1,405 damage/min over 8 seeds). Several bombers could stack rings with no readable way out.
- **`DPS_MODEL_DRIFT` on strong builds.** Up to 16 of 26 runs of one strong build were flagged, only because it ran out of targets.
- **Bugs.** The Ball Lightning cap evicted orbs without releasing them, so the live-bullet counter only ever grew. Enemies outside the collision grid (High Altitude arenas) could not be hit.

## Decision
- `Pulse Relay` mines land at `0.45` (`0.70` homing), limited by `MAX_ACTIVE_MINES` throughput. Pulses from ring-thrown zones reach the target at `0.45`; burn that comes only from such zones has `0.40` uptime. No module damage changed.
- Calico Yarn-Snare: arm time `0.9 → 1.25s`, expansion `122 → 95`, at most 2 rings live across the pack, lead `0.8 → 1.2s`. The longer lead keeps the slower ring on a player who strafes in a straight line.
- Low-side drift is flagged only on a non-clear, or a boss fight of 12s or more. High-side drift is unchanged.
- Ball Lightning eviction releases the orb. Off-grid enemies are filed in the nearest edge cell.
- The specialised-frame gate compares 9–10 slot frames on shared recipes at iLvl 90. **Limits are unchanged (1.10–1.45×).** The 5-slot Pocket Howitzer keeps the old search-vs-search comparison.

## Reasoning & Trade-offs
- Mines are meant to be weak when dropped remotely (`moduleRoles.ts`), so the rating was wrong, not the module. Contact-triggered mines end the strongest standard-frame boss recipe found.
- The frame gate began to fail (Ten-Bore 1.54×) once inflated Pulse-mine builds left the search. The narrow search had found a strong recipe on one frame and missed it on another. On one shared recipe, live boss DPS is Standard 385k, Broadhead 431k (1.12×), Ten-Bore 448k (1.16×), Igniter 508k (1.32×).
- The search ranks swarm DPS against Lv 1 enemies, where `On Kill` chains look infinite (17M rated, about 9k live). The gate now scores at iLvl 90. The rating players see already uses the area level.

## Rejected Alternatives
- **Buff Mine or Napalm**: both perform well when the chain delivers them to the target.
- **Discount every triggered mine**: contact-triggered mines matched their rating on a boss (0.96–1.13×).
- **Nerf Ten-Bore or raise the 1.45× limit**: live parity was already inside the band.

## Verification & Revisit Triggers
- **Rating vs. live, log correlation**: tuning set (46 builds) boss `0.69 → 0.79`, pack `0.67 → 0.76`; second set (32 builds) boss `0.46 → 0.54`, pack `0.55 → 0.63`. The final rule was narrowed after seeing the second set, so it is not a clean hold-out.
- **Calico at D-28, 8 seeds**: snare damage `1,405 → 918` damage/min for a pilot that ignores the notch, `129 → 14` for one that steers for it. The save still loses that stage, so this removes an unfair hit rather than lowering D-28 difficulty.
- **Known gaps**: `On Crit` chains fed by Napalm on 9–10 slot frames are still rated about twice their live boss DPS. Pocket Howitzer reaches 0.39× of the best standard-frame boss recipe live.
- **Revisit** when `MAX_ACTIVE_MINES`, mine arm time or ring patterns change, or if snares again lead damage taken in player telemetry.
