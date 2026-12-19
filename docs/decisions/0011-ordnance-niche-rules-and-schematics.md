# 0011 — Ordnance Niche Rules, Bullet-Interaction Limits & Endless Dark Schematics

## Metadata
- **Date**: `2026-12-19`
- **Game/Balance Version**: `1.17.0` (design decision; implementation lands in later records 0012–0016)
- **Status**: `Accepted`
- **Affected Files**: `docs/plans/ORDNANCE_EXPANSION_PLAN.md` (plan); future `src/game/moduleRoles.ts`, `src/game/schematics.ts`, `src/game/threatProfile.ts`, `scripts/scenarioAudit.ts`, `scripts/lib/scenarios.ts`

## Context & Observed Data
- **Harnesses still model the pre-360° arena.** `simulateParityPlan` (`scripts/playtest.ts`) and `simulatePlan60Hz` (`scripts/comboAudit.ts`) place the boss at the top and the swarm in a frontal fan, aim straight up, and pick Barnaby's distance **per projectile type** (mines about 92px, glaives about 162px, flak closer than rivets). `HandicappedPilotAI` homes to `WORLD_H * 0.78`. The cost of short range is therefore invisible in tests, which matches the long-standing "melee feels weak" report.
- **Recurring balance misses fall into four classes** (records 0001–0003, module-design skill traps):
  1. Per-contact multiplication: Chaff v1, Static Coil v1, Escort point-blank grinding, Sawtooth re-fork, Rime Primer on AoE.
  2. Untested geometry: wall camping, choked-beam overlap, point-blank range, and now the 360° arena.
  3. Presets and the bot lagging behind the game.
  4. Scoring-weight bias (65/35 single-target).
- **Parity bands flatten identity.** Every projectile is tuned to the same two-axis envelope (Boss `0.75–1.15×`, Swarm `0.85–1.60×`), so projectile choice matters less than chain shape.
- **The Endless Dark has no persistent track**, unlike the Maw (Shards and Refits) and the Eternal Light (Seals and Keystones).

## Decision
1. **Rules ORD-R1..R12** in `docs/plans/ORDNANCE_EXPANSION_PLAN.md` §1 are binding for all future modules. Key points:
   - Niche rule, enforced through a role inventory.
   - Player offence may **slow** enemy bullets only through zones, once per bullet, with a floor of `0.60×`; it never removes or redirects them. Propwash Chaff stays the only, globally capped (`6/s`) exception.
   - Shared suppression budget: shots fired by regular mobs drop by at most 25%; bosses never freeze.
   - Weapons feed existing defence layers only through position or state.
   - Range-risk bonuses read Barnaby's distance; melee emitters are anchored to Barnaby (triggers change *when*, not *where*).
   - Proc budget per root shot.
   - No experimental flag.
2. **Balance target becomes "best somewhere, best nowhere else":**
   - an 8-scenario matrix;
   - a combined clear score (throughput × survival^K);
   - gates G1–G11.
   This replaces the two-axis parity envelope.
3. **Ice becomes crowd control.** Chill slows movement and fire rate; Freeze has per-enemy diminishing returns (`1 → 0.5 → 0.25 → immune for 10s`); bosses get Frostbound instead. **Lightning becomes crit spread** through Charge and Discharge.
4. **New archetypes ship as Endless Dark Schematics.** They are bought for Brass Scrip from tiers unlocked at D-5..D-50 in a new Hangar Drafting Table tab, and can also be won as advertised Bounty rewards (including next-tier early access). Unowned schematics stay out of every drop pool. Existing experimental modules graduate into campaign act tiers.

## Reasoning & Trade-offs
- Bullet deletion bypasses every capped defence layer (Armor, Evasion, Energy Shield, Hull, post-armor DR) and grows with offence investment. Slowing preserves dodging and is bounded by the speed floor and the 15% budget.
- Barnaby-anchored melee lets close range carry a real damage premium without triggers carrying that premium to range for free.
- Opt-in schematic pools add content without diluting the drops players are chasing, and give the Endless Dark a goal of its own.
- Accepted cost: Phase 0 harness changes will move every parity number, and many inventory rows will fail at first. Gates start report-only.

## Rejected Alternatives
- **Bullet-blocking ice wall, bullet-destroying Prop-Blade, Mirror Shell, Scrap Magnet**: they trivialise dodging and stack on top of defence layers.
- **Schematic discounts as Bounty rewards**: replaced by schematics granted directly.
- **Bounty-exclusive schematics**: they gate optional content too hard.
- **Keeping per-archetype harness distances**: they hide the cost of range, the exact property melee balance depends on.

## Verification & Revisit Triggers
- **Before / After Metrics**: recorded per phase in 0012–0016 (scenario-matrix rows, parity/combo deltas, freeze uptime, proc p95).
- **Revisit Triggers**:
  - K_SURVIVAL makes any utility module top-3 in more than 3 scenarios.
  - `scenario-audit` runtime exceeds 10 minutes.
  - Telemetry shows a specialist's pick rate in its niche below 10% while its gates pass (a legibility problem).
