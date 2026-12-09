# 0001 — Chain Ceiling, Static/Live Calibration, Endless Dark Pacing & Act 2–4 Roster Rebalance

## Metadata
- **Date**: `2026-12-09`
- **Game/Balance Version**: `1.15.0`
- **Status**: `Accepted`
- **Affected Files**: `src/game/types.ts`, `src/game/chainCompiler.ts`, `src/game/catalog.ts`, `src/game/engineState.ts`, `src/game/ordnanceCombat.ts`, `src/game/balanceAnalyzer.ts`, `src/game/progression.ts`, `src/game/engine.ts`, `src/game/rendering/entitiesRenderer.ts`, `src/game/defenseCompiler.ts`, `src/game/enemies/act2SpiderCats.ts`, `src/game/enemies/act3MoltenCats.ts`, `src/game/enemies/act4SanctumCats.ts`, `src/components/hangar/OrdnanceChainBench.tsx`, `scripts/balance.ts`, `scripts/playtest.ts`

## Context & Observed Data
60Hz human-level playtesting (`human_avg` / `human_casual`), combinatorial fuzzing (`combo-audit`), and Endless Dark stress suites (`playtest:deep`) surfaced six structural balance and modeling gaps:
1. **Direct Stat-Stick Dominance**: Top 5 fuzzed 60Hz builds were all 7-slot direct stacks (`4–6 mods -> 1 proj`), peaking at `20,317` live Boss DPS (`5.74×` fuzzer median `3,539`), crowding out multi-stage trigger chains.
2. **Projectile Outliers & Physics Bugs**:
   - `Magneto-Snare (VTX)` stacked overlapping vortices onto bosses (`94` bare parity `1.25×` median) while `Crit-Vortex Loop` cleared D-30/D-45 at `100%` minHP and `+10` depths unupgraded.
   - `Sawtooth Disc (SAW)` was dead-last bare (`58` Boss `0.77×` median), while `PRC + DRF×2 + FRK + HOM + RPD + SAW` hit `+93%` live-vs-static drift (`peak=73` bullets) because `applyBulletHit` re-forked on every pierce/bounce without consuming `forkCount`.
   - `Flak Canister` proximity detonations passed `e.id` as `ignoreEnemyId` and skipped `onCrit`, causing `-49%` to `-62%` drift on `FLK -> ARC` triggers.
   - `Arc Spark` (`1.16×` Boss / `1.65×` Swarm) and `Napalm` (`1.09×` Boss / `1.70×` Swarm) were simultaneously top-tier Boss and Swarm.
   - `Pulse Relay (PLS->)` sagged in Endless Dark (`Spark-Coil Napalm+Pulse` C-tier `163.7s` at D-45).
3. **Static-vs-Live Categorization Drift**: 3/48 fuzzed phantom over-scored builds (`SOL EXP->` `-67%` to `-79%`), `Rotary Glaive->Mine Cleave` graded `S+` at `8%–17%` live realization (mines overshooting + inflated swarm multi-hit/fork math), and `Sopwith Arc->Bounce Mine` (`164%–271%`) & `Rotary Cleave Glaive-Kill` (`204%–219%`) under-scored at `D` tier.
4. **Endless Dark Pacing & Defense Relevance**: `B-Tier Benchmark` timed out at `180s` on D-15 and D-30 (`1.68×/10Lv` HP slope), while S-tier rigs deleted bosses on spawn at `100%` minHP.
5. **Campaign Pre-Boss Walls & Roster Cloning**: Act 3 `magma_caracal` (`~70%` presence-norm share) caused `PROGRESSION_WALL` wipes in `3-3`/`3-4`; Act 4 `hell_warlock` dominated incoming damage while `hell_gargoyle` lagged at Tier D/C; Act 2 `spider_fang` duplicated `split_orb` (4th T1 split-bullet mob).
6. **Maw Specialized Chassis Parity**: Relaxing trigger chains lifted `Std9`'s beam-search peak from `155k` to `215k`, requiring re-calibration of the 4 Final Maw specialized weapon frames (`compact_powerhouse`, `thermal_igniter`, `blast_broadhead`, `heavy_ten_bore`).

## Decision
1. **Cross-Modifier Barrel Saturation (`src/game/chainCompiler.ts`, `src/game/types.ts`, `src/components/hangar/OrdnanceChainBench.tsx`)**:
   - Added per-block modifier/multicast ordinal weights `MODIFIER_SATURATION_WEIGHTS = [1.0, 1.0, 1.0, 0.80, 0.65, 0.50, 0.40]` starting at the **4th** support feeding the same projectile block, plus gentle per-slot damage drag `max(0.84, 1 - (1 - weight) * 0.26)` (floored at `0.66`, not inherited into triggered children).
   - **Campaign 3–4 socket builds (1–3 mods/block) are 100% untouched.**
   - Surfaced directly in the Hangar UI via `CastPlan.slotModifierSaturation`: amber-copper saturated socket rings, per-slot rim `%` pills (`80%`, `65%`, `50%`), a top Barrel Saturation banner, and inspector tooltips.
2. **Trigger Chain Ceiling Lift (`src/game/chainCompiler.ts`, `src/game/catalog.ts`)**:
   - Relaxed `TRIGGER_DRAG_RATIO` `0.42 -> 0.34` and `TRIGGER_DEPTH_ATTENUATION` `{ 1: 1.0, 2: 0.76, 3: 0.54 } -> { 1: 1.0, 2: 0.84, 3: 0.64 }`.
   - Kept `Pulse Relay (PLS->)` at `maxPulses = 3` for D1, capped nested `depth >= 2` `onTimer` triggers at `maxPulses = 2` (preventing geometric double-Pulse runaway), raised base `triggerDamageMult` `0.82 -> 0.86`, and added Endless Dark (`iLvl >= 41`) pulse cadence (`0.75s -> 0.65s`) and payload scaling (`+0.35%/iLvl`, max `+14%`).
3. **Outlier, Sawtooth & Physics Fixes (`src/game/catalog.ts`, `src/game/ordnanceCombat.ts`)**:
   - **Magneto-Snare (`VTX`)**: Capped overlapping vortex ticks on Bosses at `VORTEX_BOSS_OVERLAP_CAP = 1.15` (`top1 + top2 * 0.15`), trimmed `baseDamage 20 -> 18` & `vortexBossBonusMult 0.42 -> 0.24`, lifted `vortexDpsMult 1.44 -> 1.56` (preserving full `1.45×` swarm overlap & pull).
   - **Sawtooth Disc (`SAW`) & `On-Bounce (BNC->)`**: Buffed bare feel (`baseDamage 16 -> 17`, `baseSpeed 520 -> 620`, `cooldownDelta 0.24 -> 0.215`, `attackSpeedMult 0.56 -> 0.58`, `bounceDamageRamp 0.32 -> 0.34`); added per-target re-hit ICD `SAW_REHIT_ICD_SEC = 0.22` and `BOUNCE_TRIGGER_ICD_SEC = 0.16` (zero-GC fixed arrays on `PlayerBullet`); fixed `applyBulletHit` to consume `b.forkCount = 0` on first fork and cap fork daughter bounces to `min(1, b.bounces)`.
   - **Dual-Role Trims & Triggered Mine Velocity**: Trimmed `arc_spark` (`baseDamage 14 -> 12.5`, `chainFalloff 0.75 -> 0.80`) and `napalm_canister` (`baseDamage 20 -> 17`, `zoneDpsMult 2.45 -> 2.75`); bumped `thermal_overpressure` (`burningBonusMult 0.64 -> 0.70`, `aoeMult 1.30 -> 1.32`). Triggered (`depth >= 1`) `Clockwork Sky-Mine` launches at `0.42×` speed so mines arm near the triggering target; fixed Flak proximity `ignoreEnemyId` (`-1`) and `onCrit` roll.
4. **Static-vs-Live Calibration (`src/game/balanceAnalyzer.ts`)**:
   - Mirrored `VORTEX_BOSS_OVERLAP_CAP = 1.15`; modeled piercing top-wall exit on `onExpire` (`SOL EXP->`); excluded proximity-detonating Sky-Mines from `splitting_fork` bonus in ST and Swarm; applied `Gyro-Glaive` reach efficiency & mine pack-overkill cap in Swarm; calibrated `onBounce` wall-mine alignment (`0.56 / 0.38`) and non-pierce ricochet expectation.
5. **Endless Dark Pacing & Entry Ward (`src/game/progression.ts`, `src/game/engine.ts`, `src/game/ordnanceCombat.ts`, `src/game/rendering/entitiesRenderer.ts`, `scripts/playtest.ts`)**:
   - Softened Endless Dark HP escalation (`getEnemyHpScale` Lv41–90) from `1.68×` to `1.58×` per 10 levels (Acts 1–4 `2.32×` untouched).
   - Added deep Endless Dark (`hpLevel >= 55`, D-15+) **Entry Ward** (`SPAWN_WARD_DR = 0.75`: `2.2s` Boss / `1.5s` Miniboss / `1.0s` Elite) with pulsing violet ring + Boss HUD `ENTRY WARD · 75% DR` indicator, mirrored in `scripts/playtest.ts`.
6. **Campaign Pre-Boss Polish & Split-Bullet De-cloning (`act2SpiderCats.ts`, `act3MoltenCats.ts`, `act4SanctumCats.ts`, `defenseCompiler.ts`)**:
   - `spider_fang`: Replaced `split_orb` with a 2-beat **Delayed Web-Snap Ambush** (`rappel_drop` converging twin pincer darts -> `rappel_snap` `0.38s` taut silk hold -> aimed snap fang), removing it from `split_bullet_family`.
   - `magma_caracal`: Smoothed normal salvo to `2` pairs (4 orbs), `waveAtk` `0.56×` `slag_lance`, wave `amp 36`, slower orb speed (`206 + 1.6*lv`, cap `275`), `0.58s` telegraph, and `3.45s` cooldown.
   - `hell_warlock` -> `hell_gargoyle`: Trimmed `warlock_bolt` (`27 -> 19`), `warlock_rune` (`29 -> 22`), braid `amp` (`84 -> 68`), and extended seal durations (`1.24 -> 1.40s`, radius `56 -> 50`); lifted `gargoyle_lance` (`20 -> 26`), cadence (`2.55 -> 1.95s`), speed (`304`), and added alternating center-seam lance.
7. **Maw Specialized Chassis Re-Calibration (`src/game/catalog.ts`)**:
   - Re-tuned all 4 Final Maw chassis against the new chain-led `Std9` ceiling (`214,914` at iLvl 90): `compact_powerhouse` (`damageMult 3.15, cadenceMult 1.32`), `thermal_igniter` (`1.18 / 1.09`), `blast_broadhead` (`1.08 / 1.04`), `heavy_ten_bore` (`0.76 / 0.78`).

## Reasoning & Trade-offs
- **Soft saturation from mod #4 onward** preserves full 100% power on Campaign 3–5 socket weapons and keeps 6-mod direct carries viable A/S- builds, while ensuring multi-stage trigger chains hold a clean ~15–25% ceiling advantage (`Chain7 / Direct7 = 1.23×` at iLvl 55).
- **Per-target re-hit ICD (`0.22s`) + consuming `forkCount`** stops point-blank wall-camp cascades and infinite fork explosions without capping Sawtooth to an artificial 2-hit limit, preserving authentic pinball ricochet fantasy.
- **Entry Ward on D-15+ elites/bosses** forces opening-volley dodging and defense relevance on S-tier rigs without inflating overall HP into 180s B-tier timeouts.

## Rejected Alternatives
- **Hard-capping Sawtooth Disc to 2 total hits**: Rejected because it kills the ricochet identity and makes `Ricochet Rim` / `On-Bounce` dead synergies; `0.22s` re-hit ICD + `0.16s` bounce-trigger ICD + fixing the fork bug resolves the exploit cleanly.
- **Raising `Pulse Relay` `maxPulses` from `3` to `4`**: Rejected after Pass 1 showed `PLS-> ... PLS->` D2 chains exploding `4×4 = 16` pulses (`Std9` spiked to `286k` and broke Maw chassis parity); keeping D1 at `3` and capping nested D2 at `2` lifted `Napalm+Pulse` cleanly without runaway recursion.
- **Global flat nerf to all modifiers**: Rejected because it would hurt Acts 1–4 progression where 3–4 socket weapons have zero bloat.

## Verification & Revisit Triggers
- **Before / After Metrics**:
  - **`npm run balance`**: `51/51` -> **`52/52 (100% PASS)`** (new Assertion 52 verifies Barrel Saturation `#4:80%, #5:65%, #6:50%`, `3ModSatCount=0`, `Chain7/Direct7 = 1.23×`, `PulseCap D1=3/D2=2`).
  - **Maw Specialized Chassis (iLvl 90 Beam-Search vs `Std9=214,914`)**: `Pocket5 = 195,408 (0.91×)`, `Thermal9 = 193,719 (0.90×)`, `Blast9 = 192,791 (0.90× ST / 0.80× SW)`, `TenBore10 = 231,700 (1.08×)` — all cleanly inside parity band.
  - **`npm run playtest:parity`**: `0/17` alerts, `4/4` endgame regressions PASS (`Flak+Pierce 9s` `+2%`). Bare `Sawtooth` `58 (0.77×) -> 75 (1.00×)`; `VTX` `94 (1.25×) -> 75 (1.00×)`; `Arc` `87 -> 82`; `Napalm` `82 -> 74`.
  - **`npm run combo-audit` & `trigger-audit`**: Hidden-Power `1/48 (+93%) -> 0/48`; Phantom Over-Scored `3/48 (-79%) -> 0/48`; Pairwise drift notes `5 -> 1`; Top fuzzed ceiling `5.74× med (all Direct) -> 2.37×–2.83× med (Direct + D1 chains)`; `16/16` trigger checks PASS.
  - **`npm run boss-audit` & `mob-audit`**: `35/35` boss checks PASS; `20/20` mobs PASS; `spider_fang` removed from `split_bullet_family` (now `3/19` T1 split mobs); Act 4 anti-strafe covered by `hell_gargoyle(3)` (`SimTier B`).
  - **`npm run playtest:deep`**:
    - `B-Tier Benchmark`: D-30 `TIMEOUT 180s -> CLEAR 151.7s (90% minHP)`.
    - `Spark-Coil Napalm+Pulse`: D-30 `CLEAR 127.6s`, D-45 `C-tier 163.7s -> B-tier CLEAR 138.1s (85% minHP)`.
    - `Sopwith Arc->Bounce Mine`: static drift `164%–271% -> 105%–121%`.
    - `Rotary Cleave Glaive-Kill`: static drift `204%–219% -> 87%–143%`.
    - `Rotary Glaive->Mine Cleave`: fake `S+` -> `A` tier (`66%–99%` realization at D-30/D-45).
    - Entry Ward defense pressure: D-45 `Crit-Vortex` `100% -> 94%` minHP, `Lance->Mine` `100% -> 40%` minHP, `Bulldog` `100% -> 67%` minHP; Bounty D-30 `Crit-Vortex` `100% -> 49%` minHP.
    - Part D1 Arena-Geometry (6/6 PASS, `peak=22–34` active bullets); Part D2 Nyx Forms IV–V (2/2 CLEAR, P3 reached, `20.1s` / `20.5s`, `minHP 100% / 93%`).
  - **Campaign Playtests**:
    - `human_avg` 1–4 (seed 42): `12/16 -> 13/16` clears (`3-4` CLEAR, `4-3` CLEAR at `63%` minHP, `4-4` reaches W4/4 with `0` Act 4 `PROGRESSION_WALL` flags; `hell_warlock` share dropped `89.2% -> 49.0%`).
    - `human_casual` 1–3 (seed 101): `7/12 -> 10/12` clears (`2-3`, `2-4`, `3-1`, `3-2`, `3-4` all CLEAR).
    - `ilvl1_carry` 1–3 (seed 42): `2/12` clears (Act 1 only; `0%` Acts 2–3 — decisive gear wall preserved).
  - **`npm run lint` & `npm run build`**: 0 TypeScript errors, clean production Vite build.
- **Revisit Triggers**:
  - Adding new modifier archetypes that stack multiplicatively with speed/crit/multicast on a single block (check `MODIFIER_SATURATION_WEIGHTS` & Assertion 52).
  - Adding new Final Maw specialized weapon frames or raising max sockets above 10 (re-run Assertion 51 beam-search parity).
  - Introducing new `onBounce` or ground-zone projectiles (re-verify Part D1 geometry stress test and `combo-audit` pairwise drift).
