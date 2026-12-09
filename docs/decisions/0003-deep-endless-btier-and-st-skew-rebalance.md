# 0003 — Deep Endless Dark B-Tier Pacing, Preset Calibration & ST-Skewed Build Audit

## Metadata
- **Date**: `2026-12-09`
- **Game/Balance Version**: `1.15.0`
- **Status**: `Accepted`
- **Affected Files**: `src/game/progression.ts`, `src/game/campaign.ts`, `src/game/balanceAnalyzer.ts`, `scripts/balance.ts`, `scripts/playtest.ts`, `BALANCE_REPORT.md`

## Context & Observed Data
Player feedback ("finishing D-50 with the B-tier preset felt very, very hard") triggered a multi-seed 60Hz Endless Dark audit (`--mode=endless-audit`, 5 seeds) and a dedicated Single-Target-skewed vs. Balanced/Swarm build audit across D-30, D-45, and D-50:
1. **B-Tier Attrition Cliff in Deep Endless Dark**:
   - Across 5 seeds (`human_avg`), `buildDevBTierKitForDarkDepth` cleared only `2/5` at D-15 (`35%` avg minHP), `3/5` at D-40 (`37%`), `2/5` at D-45 (`13%`), and `2/5` at D-50 (`8%` avg minHP).
   - At D-50 (seed 42), all three B-tier rigs in the gauntlet failed (`B-Tier Benchmark` DEATH `98.5s`, `Spitfire Choke 2×2 Flak` TIMEOUT `180s`, `Spark-Coil Napalm+Pulse` DEATH `122.7s`).
   - Direct Nyx Form V sandbox took `53.7–57.2s` on `B-Tier Benchmark` alone (~2× the `28s` B-tier reference TTK).
2. **Root Causes**:
   - **Scaling Drift**: Endless Dark HP scaled `1.58×/10Lv` vs. `+41.1%/10Lv` full-rig iLvl DPS (~`-20%` relative DPS from D-30 → D-50), while enemy damage scaled `1.24×/10Lv` vs. `1.172×/10Lv` Power Cube scaling.
   - **Preset Lag & Low Realization**: `buildDevBTierKitForDarkDepth` stayed 1 socket behind real `rollWeaponSlotCount` drops (freezing at 8 slots from D-30..D-50 when Ace drops roll 9 slots 75% of the time from D-21+), delayed the 9th cube to D-25, and used a low-realization `SAW → BNC → ARC` chain (`~72–76%` live realization).
   - **Blind Spots in Test Harnesses**: `Assertion 46` only checked `0 unused slots / 0 warnings` on dev dark kits without grading their power ratio; `playtest:deep` defaulted to `depths: [1, 15, 30, 45]` (skipping D-50) and only tested an S-tier rig on Nyx Form IV–V in Part D2.
3. **Single-Target-Skewed Builds on Pre-Boss Waves**:
   - Pure ST rigs (Swarm/ST `0.93×–0.97×`) spent `108–109s` on Waves 1–4 at D-50 (vs. `71–78s` for Balanced/Swarm) and dropped to `1–2%` min HP (`Pure ST Monolith 2×2 Rivet` `15%` avg minHP, `ST Monolith Choke Beam→Rivet` `31%`), yet `evaluateBuildForAct` over-graded them `S`-tier via its `65% ST / 35% Swarm` weighting with no guardrail against low Swarm ratio.

## Decision
1. **Gentle Deep Endless Dark Scaling Ease (`src/game/progression.ts`)**:
   - Softened Lv 41–90 `getEnemyHpScale` from `1.58× → 1.52×` per 10 levels (Acts 1–4 `2.32×` untouched).
   - Softened Lv 41–90 `getEnemyDamageScale` and `getEnemyAccuracyScale` from `1.24× → 1.21×` per 10 levels (Acts 1–4 `1.58×` untouched).
2. **Calibrated Endless Dark B-Tier Preset (`src/game/campaign.ts`)**:
   - Updated `buildDevBTierKitForDarkDepth` to unlock the 9th socket at D-45+ (`6s` D-1..14, `7s` D-15..29, `8s` D-30..44, `9s` D-45..50) and the 9th Power Cube at D-15+.
   - Replaced the low-realization `SAW → BNC` chain with a clean, high-realization `Soul-Shard Lance → On-Hit → Arc Spark` B-tier progression (`whisker_seeker` at 7s, `piercing_nose` at 8s, `ricochet_rim` at 9s) that stays strictly inside the B/low-A band (`1.24×–1.42×`) instead of overshooting into S-tier.
3. **Balanced 50/50 ST/Swarm Build Grader (`src/game/balanceAnalyzer.ts`)**:
   - Rebalanced `evaluateBuildForAct` from `65% ST / 35% Swarm` to `50% ST / 50% Swarm` with symmetric guardrails (`cappedSingleRatio` and `cappedSwarmRatio`, both bounded by `max(1.45, otherRatio * 2.2)`).
4. **ST-Leaning Projectile Polish (`src/game/ordnanceCombat.ts`, `src/game/catalog.ts`, `src/game/balanceAnalyzer.ts`)**:
   - Added **Over-Bore Pop** to `Rivet-Drill` (`DRL`): when a latched target dies with remaining bore duration (`>= 0.5` tick), the drill erupts in a `64px` brass shrapnel burst (`0.55 + remainingTicks × 0.25` tick dmg, capped at 3 ticks) with `armorShredMult` and `onKill` chaining, mirrored in `drillSwarmBonus`.
   - Buffed `On Kill` (`on_kill_trigger`) `triggerDamageMult` from `2.55× → 2.68×`, resolving the 3-slot Swarm alert (`494` vs `487` DPS) and strengthening `ST Primary → On-Kill → AoE/Chain` splices.
5. **Bounty Rebalance & Full-Spectrum Audit (`src/game/bounties.ts`, `src/game/engine.ts`, `src/game/waveModifiers.ts`, `scripts/playtest.ts`, `package.json`)**:
   - **Catapult Loot for Every Tier**: Fixed `computeBountyScaling` so D-tier (`+3 max / +5 chase`, `Wdn +5%`) and C-tier (`+4 max / +6 chase`, `Wdn +7%`) now roll strictly **above** `frontierLevel` instead of 2–10 levels below it, preserving strictly rising top-end ceilings through S+.
   - **All-Tier Clearability with Challenge**: Updated Offense HP scaling to `D:-22, C:-14, B:-2, A:+2, S:+5, S+:+8..+15` (Lv 34 floor for D/C, `Math.log(1.52)` for S+), softened Defense Attack scaling to `D:-8, C:-5, B:-2, A:0, S:+2, S+:+4` with `D` (`-12`) and `C` (`-7`) offense attack caps, and trimmed Double Boss per-boss HP from `0.72× → 0.62×`.
   - **Full-Stage `flak_barrage` Pacing**: When `world.activeBounty` is active, capped non-finale flak salvos at 5 rings, raised `bountyDodgeMult` `1.08 → 1.22`, and added `+0.55s` salvo cooldown (normal Sky Events untouched).
   - **Full Bounty Test Coverage**: Wired all 7 Bounty mutators into `scripts/playtest.ts`, added `npm run bounty-audit` (6 tiers × Standard/Double-Boss + all 7 mutators head-to-head + catapult iLvl sampling), and locked in Assertion 49 above-frontier catapult invariants in `scripts/balance.ts`.
6. **Permanent Regression Guardrails (`scripts/balance.ts`, `scripts/playtest.ts`)**:
   - `Assertion 46` now enforces `0.95× <= ratioToActTarget <= 1.45×` on `buildDevBTierKitForDarkDepth` across D-1, D-15, D-30, D-40, and D-50; Section 14C now includes D-50.
   - `playtest:deep` now defaults to `depths: [1, 15, 30, 45, 50]` and tests both `B-Tier Benchmark` and `Gale-Force Lance→Mine` against Nyx Forms IV–V in Part D2.
   - Added `--mode=endless-audit` to run 5-seed B-tier reliability + ST-skewed vs. Balanced/Swarm deep Endless audits on demand.

## Reasoning & Trade-offs
- **Slightly easier B-tier without collapsing S-tier progression**: Moving HP from `1.58× → 1.52×` eases D-50 HP by `~17.6%` and D-50 damage by `~11.5%`, lifting D-50 B-tier clears from `2/5 (8% minHP)` to `5/5 (62% minHP, 144.2s avg)` while keeping genuine hull tension (`3%–100%` minHP across seeds, `4/5` at D-40).
- **Authentic ST vs. Swarm trade-offs**: Pure ST builds now clear D-50 reliably (`2/2`, `72–100%` minHP on A/S ST rigs) while still clearing Waves 1–4 `~17–29s` slower than Balanced/Swarm rigs and beating Swarm rigs on Boss TTK.

## Rejected Alternatives
- **Adding `rapid_breech` + `splitting_fork` to the B-tier preset**: Rejected immediately after Assertion 46 flagged the kit overshooting to `S`-tier (`2.08×–2.62×` at D-30..D-50).
- **Flattening Endless Dark HP to `1.41×/10Lv` (zero scaling drift)**: Rejected because it would let unupgraded S-tier rigs steamroll 15+ depths ahead without upgrading gear.

## Verification & Revisit Triggers
- **Before / After Metrics**:
  - **`npm run balance`**: `52/52 PASS` (`DevKits=true[D1:B(1.26×),D15:B(1.24×),D30:A(1.42×),D40:B(1.3×),D50:A(1.36×)]`).
  - **`npm run playtest:parity`**: `0/17` projectile drift alerts, `4/4` endgame regressions PASS.
  - **Multi-seed B-Tier Preset (`--mode=endless-audit`, `human_avg`, 5 seeds)**:
    - D-15: `2/5 (35% HP)` → **`5/5 (157.4s, 82% HP)`**
    - D-30: `5/5 (153.4s, 43% HP)` → **`5/5 (145.3s, 83% HP)`**
    - D-40: `3/5 (37% HP)` → **`4/5 (143.8s, 48% HP)`**
    - D-45: `2/5 (13% HP)` → **`5/5 (137.8s, 99% HP)`**
    - D-50: `2/5 (8% HP)` → **`5/5 (144.2s, 62% HP)`**
  - **ST-Skewed Audit at D-50 (`human_avg`, 2 seeds)**: `Pure ST Monolith 2×2 Rivet` `130s / 15% HP` → **`113s / 83% HP`**; `ST Monolith Choke Beam→Rivet` `132s / 31% HP` → **`106s / 100% HP`**; `ST Bullpup Drill→Rivet` `119s / 47% HP` → **`108s / 72% HP`**.
  - **`npm run lint` & `npm run build`**: 0 TypeScript errors, clean Vite production build.
- **Revisit Triggers**:
  - Changing Endless Dark enemy HP/damage curves or adding new Void wave swarm packs.
  - Adjusting `evaluateBuildForAct` tier cutoffs or adding new Dev B-tier presets.
