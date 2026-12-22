# 0013 — Forked Frames: Branching Trigger Lanes

## Metadata
- **Date**: `2026-12-21`
- **Game/Balance Version**: `1.17.0`
- **Status**: `Accepted` for topology, compiler and runtime rules. The parity gate was replaced by [0016](0016-casual-walls-and-honest-ratings.md), which these frames pass.
- **Affected Files**: `src/game/catalog.ts`, `src/game/chainCompiler.ts`, `src/game/ordnanceCombat.ts`, `src/game/chainReadout.ts`, `src/components/hangar/*`, `scripts/lib/{buildSearch,forkedParity,forkedPresets}.ts`, `scripts/{balance,triggerAudit,comboAudit,scenarioAudit}.ts`

## Context & Observed Data
Every weapon was a single row, so a trigger could only ever launch one payload. Forked Frames let the trigger in the stem's last socket launch 2 or 3 parallel lanes.

| Frame | Lanes | Stem | Slots | Layout at 9 slots | Shared mod efficiency | Branch width attenuation | Availability |
| --- | ---: | ---: | ---: | --- | ---: | ---: | --- |
| `wishbone_manifold` | 2 | 3 | 7–9 | 3 + {3, 3} | 0.85 | 1.0 | Act 3+ drops and Bazaar |
| `trident_manifold` | 3 | 3 | 8–9 | 3 + {2, 2, 2} | 0.75 | 1.0 | Act 3+ drops and Bazaar |

(Taken from the code; the original design spec is not in this repository.)

Measured parity (Ace, 9 slots), as `best live forked build / best live Standard 9-Slot build`. Gates: boss and pack 0.80–1.10, ring at most 1.30, drift at most 15 points worse than linear. Sweep used 2 seeds.

| Stem | Efficiency | Wishbone 55 (boss / pack / ring) | Wishbone 90 | Trident 55 | Trident 90 |
| ---: | ---: | --- | --- | --- | --- |
| **3 (shipped)** | **0.85 / 0.75** | 0.32 / 0.25 / 0.85 | 0.41 / 0.16 / 0.57 | 0.35 / 0.16 / 0.83 | 0.35 / 0.11 / 0.50 |
| 3 | 1.5 | 0.52 / 0.30 / 0.98 | 0.67 / 0.20 / 0.75 | 0.50 / 0.41 / 1.01 | 0.52 / 0.11 / 0.68 |
| 4 | 1.5 | 0.69 / 0.72 / 1.32 | 0.92 / 0.59 / 0.99 | 0.82 / 0.35 / 1.37 | 1.06 / 0.54 / 0.99 |
| 5 | 1.0 | 0.74 / 0.55 / 1.44 | 0.88 / 0.38 / 1.06 | 0.71 / 0.37 / 1.46 | 0.80 / 0.52 / 0.98 |
| 5 | 1.2 | 0.98 / 0.55 / 1.64 | 1.18 / 0.33 / 1.21 | 0.94 / 0.37 / 1.74 | 1.05 / 0.64 / 1.19 |
| 5 | 1.5 | 1.41 / 0.61 / 1.91 | 1.71 / 0.41 / 1.42 | 1.36 / 0.42 / 1.87 | 1.54 / 0.87 / 1.49 |

## Decision
- Topology lives on the blueprint and is never saved. The first `stemSlots` sockets are the stem; the rest fill lanes round-robin, so a Socket Punch extends the shortest lane. Random locks stay inside the stem.
- A trigger in the stem's last socket, with a projectile before it, creates one binding per lane. Its cost is charged once, plus the summed lane drag. The split works at any stem depth, so `P → T → P → T ⇒ lanes` keeps its lanes.
- Modifiers between the stem projectile and the split trigger feed every lane at `SHARED_STEM_MOD_EFFICIENCY`. Multicasts there are unused, with a warning.
- Without a split trigger the frame compiles as a plain row, `stem ++ lanes`.
- Runtime trigger caps count events, not bindings.
- `balance` asserts the parity gate and **currently fails it**. The shipped values are unchanged because no tested pair passes and tuning by feel is ruled out.

## Reasoning & Trade-offs
- Efficiency moves boss and ring together but barely moves pack, so it cannot satisfy both ends. Longer stems help most, but stem 5 already breaks the ring cap at iLvl 55 before pack reaches its floor.
- Likely cause: a linear 9-slot chain multiplies procs through two trigger depths, while a fork adds parallel payloads at one depth. Pack clear rewards the multiplication.
- The shipped frames err on the weak side. A plain-row fallback build on the same frame is not limited this way.
- The parity search was rebuilt because it discarded most swarm-ranked lanes and split triggers. Both frame types now get the same beam search, hill-climb and live re-rank. Static scoring uses level-appropriate enemy HP; the Lv 1 default overrates On-Kill.
- The search is heuristic, and ring_360 has no static axis, so its finalists are only covered by keeping one start per trigger pattern.

## Rejected Alternatives
- Widening the gate until it passes: hides a 2–9× pack gap.
- Efficiency 1.5 with stem 5: overshoots boss (up to 1.71×) and ring (up to 1.91×).
- Raising global trigger constants: changes every linear weapon.

## Verification & Revisit Triggers
- **Trigger audit**: every trigger event fires every lane exactly as often as a linear chain; worst-case load peaks at 499 (2 lanes) and 688 (3 lanes) of 2000 bullets.
- **Projectile physics**: unchanged, so `balanceCalibration.generated.json` was not regenerated.
- **Revisit Triggers**: the parity decision above (needs a knob beyond stem length and shared efficiency, or a different target for pack); nested splits; conditional lanes; shared multicasts; a Manifold module; any change to `TRIGGER_DEPTH_ATTENUATION`.
