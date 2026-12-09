---
name: winghound-balance-testing
description: Codifies Winghound's core gameplay values, progression curve targets, headless simulator & browser-agent constraints, loot/event guardrails, and static + live balance failure modes. Use whenever running balance tests, auditing progression/loot curves, tuning weapons/modules/defenses/enemies, or adding new combat content.
skill_version: 1.7.0
last_revised_game_version: 1.16.0
revision_staleness_threshold: 3
last_revised_date: 2026-12-09
min_valid_telemetry_version: 1.16.0
last_telemetry_audit_version: 1.15.0
last_telemetry_audit_date: 2026-12-09
---

# Winghound Balance Testing & Playtest Evaluation Skill

> **Skill Version**: `1.7.0`  
> **Last Revised at Game Balance Version**: `1.16.0` (`2026-12-09`)  
> **Live Telemetry Floor (`min_valid_telemetry_version`)**: `1.16.0` (synced with `MIN_VALID_TELEMETRY_VERSION` in `src/game/version.ts`)  
> **Last Audited Live Telemetry**: `1.15.0` (`2026-12-09`)  
> **Mechanical Decision Log**: `docs/decisions/README.md`  
> **Self-Audit Staleness Threshold**: `>= 3` minor/major game versions (or any structural gameplay addition)

---

## 1. Version Governance & Mandatory Self-Audit Protocol

Before running a balance audit or signing off on gameplay changes, **always perform this staleness check first**:

1. Check the current **Game Balance Version** recorded in `DESIGN_BIBLE.md` (header metadata) and compare it to `last_revised_game_version` in this skill's frontmatter.
2. **Re-examine this skill if EITHER condition holds:**
   - **Version Drift**: `>= 3` game/balance versions have shipped since `last_revised_game_version` (e.g., `1.4.0` → `1.7.0+` or `2.0.0+`).
   - **Structural Scope Change**: A new Campaign Act/biome, new enemy/boss archetype, new projectile/modifier/trigger mechanic, new defense pillar/grid expansion (`4×4`), new Sky Event, meta-progression/crafting sink, or mobile control overhaul has been introduced.
3. **Self-Audit Checklist (when triggered):**
   - Are the **Target Progression Curves** (§3) still accurate for the current Act count and endgame structure?
   - Does `scripts/playtest.ts` accurately model all new enemy behaviors, hazards, bosses, Sky Events, and realistic per-Act B-tier kits (`buildDevBTierKitForAct` in `src/game/campaign.ts`)?
   - Does `scripts/balance.ts` + `src/game/balanceAnalyzer.ts` have regression invariants covering every newly added mechanic?
   - Does `PlaytestStageRecord` (`src/game/playtestTypes.ts`) capture all relevant anomaly flags without false positives or blind spots?
4. **Update Discipline**: Whenever you extend or revise this skill's criteria, rubrics, or thresholds:
   - Bump `skill_version` (`MAJOR.MINOR.PATCH`: patch = threshold tweak, minor = new check/rubric/act target, major = new testing architecture).
   - Update `last_revised_game_version` and `last_revised_date` in both the YAML frontmatter and header.
   - Append a concise entry to **§8 Revision History**.

---

## 2. Core Gameplay Values & Pass/Fail Rubrics

Every test run—whether via the fast Node 60Hz simulator (`npm run playtest`) or a live headless browser agent—must evaluate the game against *Winghound*'s five non-negotiable pillars (`DESIGN_BIBLE.md` §1):

| Pillar | What to Inspect | Pass Criteria | Fail Red Flags |
| :--- | :--- | :--- | :--- |
| **1. Critters First, 60–30–10 Clarity** | Mid-combat frames, dense bullet waves, friendly AoEs (Napalm/Vortex/Flak), Sky Event indicators, visual clarity toggles (`30–100%` player shot opacity, subtle green/red outlines). | Enemy shots always render *above* friendly AoEs/projectiles with crisp foreground contrast; 60% calm sky backdrop; zero green chroma-key fringe or missing sprites; HUD never blocks arena edges. | Friendly explosions blinding incoming lethal shots; unreadable bullets; broken sprite orientation or canvas scaling. |
| **2. Combinatory Theorycrafting & Controlled Game-Breaking** | Static compiler sweep (`npm run balance`) + live multi-depth trigger chains under load. | Wild combos feel genuinely rewarding; systemic limiters hold (`2,000` bullet pool, `140` spawns/frame, Overcharge Compression at 60fps, `1.45×` Napalm/Vortex overlap cap, heavy trigger cast-time drag, `<100%` defense caps). | Single-module stacking dominating all slots; >2–3 dead modules at `0/120` top builds; frame drops `<50fps` or GC stalls under heavy cascades. |
| **3. Intentional Grind & Fair Progression Walls** | Clear rates, stage durations, and `minHullPct` across `act_matched_b`, `undergeared_minus1`, and `ilvl1_carry` presets. | Smooth Act 1 onboarding; Act 2 clearable with A2 Boss serving as a fair gear check on unlucky drops; Act 3 requiring moderate (not brutal) gearing up from A2 Boss; `ilvl1_carry` failing decisively by Act 3. | Inverted difficulty (Act 1 harder than Act 3); Act 3 trivialized at `100%` min Hull; pre-finale waves harder than the Act Boss itself. |
| **4. Item Level Churn + Strict Weapon Cap** | Dropped `itemLevel` across all sources (regular, elite, miniboss, act boss, treasure cat, event caches). | `weapon.itemLevel <= areaLevel` holds **100%** (0 violations); `iLvl(L+5, R) > iLvl(L, R+1) > iLvl(L, R)` & `iLvl(L+1, R) > iLvl(L, R)` monotonic across all 43 scalable archetypes; Boss Relics timeless & `<= 10%` drop rate. | Any weapon dropping above `areaLevel`; premature high-slot chassis trivializing early Acts. |
| **5. Physical Risk-Reward & Fair Telegraphing** | Crate pickup ratio, boss loot scoop window, early-hit deaths on flankers/snipers/flak/lungers. | Zero map-wide loot vacuum; pilot collects `~65–95%` of crates via calculated risk; boss scoop window (`6.5s+`) lets players grab spoils cleanly; zero unavoidable spawn hits (`>=220px` flank buffer, `0.65s` grace, clear sniper/flak/lunge telegraphs). | Crates routinely expiring unreachable; instant off-screen damage; boss stage ending before loot can be collected. |

---

## 3. Canonical Progression & Difficulty Curve Targets

Calibrate enemy scaling, wave density, and representative per-Act B-tier kits (`buildDevBTierKitForAct`) against these concrete expectations on the 10-levels-per-Act ladder (`+1, +4, +7, +10` per Act):

* **Act 1 (`1-1` → `1-4` Baron von Whiskers · Area Lv 1, 4, 7, 10):**
  * **Target Feel**: Readable, forgiving early game with gradual stage-to-stage ramp. Desktop pilots clear Act 1 smoothly with starter + Act 1 drops (`iLvl 1–10`); `human_avg` (`act_matched_b`, `iLvl 5`) should clear `1-1..1-4` at **>= 75% clear rate** without stalling on pre-finale waves (`1-4` Wave 3 must never be deadlier than Baron).
  * **Stage Pacing**: Regular Act 1 stages ~`55–95s` (flag sluggishness if basic Act 1 stages routinely exceed `110s`).
* **Act 2 (`2-1` → `2-4` Arachne von Silk · Area Lv 11, 14, 17, 20):**
  * **Target Feel**: Noticeable tactical step-up (Cinder Caverns melee Spider-Skitter lunges, Web Weavers, Gloom-Fangs). Desktop players with normal drops clear `2-1..2-3` reliably; **Act 2 Boss (`2-4` Lv 20 Arachne)** may require **1–2 farming runs if drops were unlucky** (`undergeared_minus1` should feel pressured/fail often on `2-4`, while `act_matched_b` at `iLvl 15` clears reliably with real hull tension `~25–75%` min HP).
  * **Mobile Awareness**: Touch virtual-stick dodging is inherently harder than desktop mouse+WASD—telegraphs on fast lungers (`spider_skitter`, `>= 0.54–0.62s`) and snipers must remain fair for `human_casual` / mobile play.
* **Act 3 (`3-1` → `3-4` The Molten Core · Boss Ignis von Vulcan · Area Lv 21, 24, 27, 30):**
  * **Target Feel**: Magma-armored cat squadron (`magma_imp`, `obsidian_tortie`, `slag_siamese`, `boss_ignis`) with delayed volcanic fissures and thermal Scorch combos (`Magma Mortar`, `Thermal Overpressure`, `Napalm Canister`, `Obsidian Core Mantle`). Requires **some (but not excessive) gearing up from Act 2 Boss**—typically a handful of Act 2/3 upgrades (4–5 slot Brass/Ace chassis, `iLvl 15–25` modules & 4–6 cubes).
  * **Verification**: `ilvl1_carry` **must** fail (`0%` clears, zero `UNDERGEARED_PASS`). `undergeared_minus1` (Act 2 `iLvl 15` gear entering Act 3) should scrap through early Act 3 (`3-1`) with strong play but hit a clear wall before clearing `3-4` Ignis (`Lv 30`). `act_matched_b` (`iLvl 25`) clears Act 3 reliably with genuine hull tension.
* **Act 4 (`4-1` → `4-4` The Ashen Sanctum · Boss Lord Purr-dition · Area Lv 31, 34, 37, 40):**
  * **Target Feel**: Charred gothic cathedral ruins patrolled by Brimstone Demon-Cats (`hell_imp` / Rakan-hiss, `hell_gargoyle` / The Scratcher, `hell_warlock` / Arch-Tabby Mal-feline, `boss_purrdition` / Lord Purr-dition) with Crimson Lightning Hose sweeps, Bone-Cage exit-gate seals, and full-catalog endgame combos (`Soul-Shard Lance`, `On Bounce`, `Gyro-Glaive`, `Magneto-Snare`, `Splitting Fork`, `6-Way Nova`, `Crimson Soul-Shard` relic).
  * **Verification**: `ilvl1_carry` fails decisively (`0%` clears). `undergeared_minus1` (Act 3 `iLvl 25` gear) faces steep pressure and should struggle/fail on `4-4` Purr-dition (`Lv 40`). `act_matched_b` (`iLvl 35`, 6-slot chassis, 7 cubes, 1 earned Relic) clears Act 4 reliably with tangible boss tension (`minHP ~20–75%`).
* **The Endless Dark (`D-1` → `D-50` · Area Lv 41–90 · 5 Waves + T2 Bosses / Arch-Baroness Nyx Forms I–V):**
  * **Target Feel**: 5-wave endgame ladder (`1.52×/10Lv` HP, `1.21×/10Lv` Dmg/Acc, `1.172×/10Lv` iLvl). T2 Void-Touched Act Bosses anchor Lv 5 milestones (`D-5, D-15, D-25, D-35, D-45`) and Arch-Baroness Nyx anchors Lv 10 milestones (`D-10..D-50`).
  * **Verification**: Calibrated B-tier presets (`buildDevBTierKitForDarkDepth`, `0.95×–1.45×` target) clear `D-1..D-50` reliably (`4/5–5/5` seeds, `~135–155s` in Deep ED) with genuine hull tension; S-tier rigs land `~1.8×–2.4×` B-tier DPS early and never steamroll 15+ depths unupgraded. Verify via `npm run playtest:deep` and `--mode=endless-audit`.
* **The Final Maw (`M-1+` · Area Lv 91+ · Continuous Descent & Leviathan-Cat Charybdis every 5 depths):**
  * **Target Feel**: Continuous Shard-farming & chase-blueprint descent (`M-5, M-10, M-15…` solo Charybdis). Specialized Maw chassis (`compact_powerhouse`, `thermal_igniter`, `blast_broadhead`, `heavy_ten_bore`) sit `~1.10×–1.45×` above standard 9-slot Endless weapons in their specialty lane (`MDR-0002`); 4×4 Defense Bay refits strictly obey `<100%` PoE caps.

---

## 4. Playtest Constraints (Headless Simulator & Browser Agents)

### 4.1 Local 60Hz Simulator (`npm run playtest`)
Use the zero-token local 60Hz simulator as the primary fast feedback loop:
* **Handicapped Pilot Profiles (Never Omniscient TAS Bots):**
  * `human_casual` (`300ms` reaction delay, `7.0°` aim jitter, `125px` threat radius) — approximates casual desktop or mobile touch play.
  * `human_avg` (`220ms` reaction delay, `4.5°` aim jitter, `155px` threat radius) — canonical primary balance benchmark.
  * `human_ace` (`150ms` reaction delay, `2.5°` aim jitter, `190px` threat radius) — skilled bullet-hell pilot ceiling check.
* **Gear Presets:**
  * `act_matched_b` — realistic stage-scaled B-tier kit (`buildDevBTierKitForAct(act, stageIndex)` scales gear iLvl across `X-1..X-4` and adds a 7th defense cube on late Act 4+ stages; strictly obeys Act unlocks and realistic Relic scarcity).
  * `undergeared_minus1` — prior-Act B-tier kit (tests Act transition steepness).
  * `ilvl1_carry` — solid 3-slot `iLvl 1` combo (tests Act 2 stretch & Act 3 hard gear wall).
* **60Hz Projectile Parity & Model-vs-Reality Drift Arena (`npm run playtest:parity`):**
  * Runs every projectile archetype head-to-head in the real 60Hz `ordnanceCombat.ts` physics engine across standardized **Boss Hover Range** (near top wall `y ≈ 128px`) and **Swarm Pack Range** (6 moving targets, `human_avg` `±4.5°` aim jitter).
  * Compares live 60Hz DPS directly against `balanceAnalyzer.ts` static estimates and flags `BOSS_DRIFT` / `SWARM_DRIFT` (`> 35%`), `DUAL_ROLE_OUTLIER` (`> 1.35×` median in both Boss & Swarm), and `UNDERPERFORMER` (`< 0.55×` median in both).
* **Granular DPS & Hazard Telemetry:** Every human and bot stage record tracks `combatSec`, `effectiveDps`, `dpsVsModelRatio`, per-projectile `damageByProjectile` / `shotsByProjectile` / `hitsByProjectile`, trigger-depth split (`D0..D3`), damage category split (`direct` / `secondary` / `dotZone`), and incoming `damageTakenBySource` (flagged by `DPS_MODEL_DRIFT` when live combat DPS diverges `>= 2.4×` or `<= 0.18×` from static model).
* **Run Budgets & Checkpointing:** Always set explicit `--max-stages`, `--max-deaths`, `--max-sim-sec` (`>= 1600` for 4-Act runs), and a fixed `--seed` when A/B comparing patches.

### 4.2 Live Headless Browser Agent Rules (Playwright / Puppeteer)
When running an interactive headless-browser agent against the live Vite app:
* **Input Purity:** Drive strictly through real DOM/Canvas inputs (`keyboard`, `mouse`, touch events)—never mutate internal engine state or cheat dodging with zero-latency internal coordinates.
* **UI Meta-Loop Verification:** Exercise Title → Campaign Map → Hangar / Defense Bay (drag-and-drop & tap-to-swap, locked-slot boundaries, cube synergy glow, relic dedupe) → Sortie → End Modal → `localStorage` persistence across reload.
* **Viewport Parity:** Test both desktop (`1280×720`) and mobile touch (`390×844`) layouts.
* **Performance Telemetry:** Measure real `requestAnimationFrame` FPS (`p95 frame time < 20ms`) and JS heap stability across multi-stage sessions with high-slot Overcharge builds.

### 4.3 Live Human Telemetry Watermark & Legacy Log Cutoff
When evaluating real player telemetry exported from the Admin panel (Firestore `telemetry_events`) or local human playtest logs:
* **Hard Floor Disregard (`MIN_VALID_TELEMETRY_VERSION`):** Always disregard any log with `balanceVersion < min_valid_telemetry_version` (enforced automatically in `src/game/telemetry.ts` and `src/hooks/usePlaytestLogger.ts` via `MIN_VALID_TELEMETRY_VERSION` in `src/game/version.ts`, and never included in `.md`/`.ndjson` exports). Also exclude any diagnostic `*-diag` records or untagged legacy logs.
* **Audit Watermark Discipline:** Compare incoming telemetry against `last_telemetry_audit_version` and `last_telemetry_audit_date` in this skill's frontmatter:
  * If a new `BALANCE_VERSION` has shipped since `last_telemetry_audit_version`, analyze **only** runs on the new `balanceVersion` (or `>= min_valid_telemetry_version` if a prior minor patch had no combat/loot changes).
  * If auditing incrementally within the **same** `balanceVersion`, prioritize runs newer than `last_telemetry_audit_date` (or note cumulative sample size clearly so earlier findings are not double-counted).
* **Desktop vs. Touch Segmentation:** Always evaluate **Desktop (`deviceClass: 'desktop'`)** as the primary balance benchmark against §3 targets. Inspect **Touch / Mobile (`deviceClass: 'touch'`)** separately as a secondary audience—expect lower clear rates and more hits taken, and use touch data to spot unfair telegraphs/controls rather than nerfing Desktop challenge.
* **Post-Audit Bookkeeping:** After completing a live telemetry balance review:
  1. Update `last_telemetry_audit_version` and `last_telemetry_audit_date` in this skill's frontmatter and header.
  2. If the audit leads to combat, enemy, progression, or loot tuning changes, bump `BALANCE_VERSION` and `MIN_VALID_TELEMETRY_VERSION` in `src/game/version.ts` (and mirror `min_valid_telemetry_version` here) so pre-patch runs are automatically excluded from future exports.

---

## 5. Loot Economy & Sky Event Guardrails

* **Baseline Drop Rate & Category Split:** Target **`~1.0–2.0` total drops/stage** (`1.4–1.9` expected mean) with **Modules (~53% avg) > Power Cubes (~32.5% avg) > Weapon Chassis (~14.5% avg)** plus 4-drop Trigger drought protection.
* **Strict Weapon Cap:** `weapon.itemLevel <= areaLevel` on **every** drop source (regular, elite, miniboss, act boss, treasure cat, event bonus caches). Modules/Cubes retain capped `+1` (Miniboss) / `+1–2` (Act Boss) iLvl finale chase rolls.
* **Tabled Systems (`0%` Natural Drops):** Defensive Relics (`BOSS_RELIC_DROP_CHANCE = 0`) and Legendary (`mythic`) tier (`0%` drop weight; Ace-Grade ceiling) are tabled pending future single-relic and unique-effect reworks (`BACKLOG.md`).
* **Sky Event Cadence & Unlocks:**
  * **Act 1:** Disabled (`0` events).
  * **Act 2:** `Hold the Line`, `Treasure Cat`.
  * **Act 3:** Adds `Ace Squadron`, `Flak Barrage`.
  * **Act 4+:** Adds `360° Swarm` (full roster).
  * **Max 1 Event Per Stage** (`stageModifierTriggered` latch); finale waves are always pure; `~18%` per eligible wave (`~30–38%` of Act 2+ stages).
* **Event-Aware `LOOT_FLOOD` & Quality-Over-Quantity Rule:**
  * Clean stage (no Sky Event): `> 3` drops flags `LOOT_FLOOD`.
  * Rare Sky Event stage (`waveEvents.length > 0`): up to **4 drops** is acceptable (`> 4` flags `LOOT_FLOOD`). Prefer rewarding Sky Events via **higher rarity luck & Ace caches** rather than inflating raw drop quantity multipliers.
* **Act-Aware Build Evaluator:** `evaluateBuildForAct(plan, weapon, actNumber)` grades builds (`D`–`S+`) against Act-scaled Boss HP (`28s` B-tier TTK baseline), and run telemetry (`PlaytestStageRecord`) records `damageDealt`, `damageTakenRaw/Hull/Shield`, `drops`, `buildTier`, and `buildDps`.

---

## 6. Static & Live Balance Failure Modes Checklist

Inspect both `BALANCE_REPORT.md` (`npm run balance`) and `playtest-logs/*.summary.md` (`npm run playtest`) for these failure modes:

1. **Invariant Failures:** Any `< 100%` pass rate in `npm run balance` is an immediate release blocker.
2. **Dead / Unused Modules:** Flag any ordnance module appearing in `0/120` top Single-Target & Swarm builds. Distinguish true underpowering from utility/aim-assist modules (`Homing Seeker`, `Ricochet Rim`) that gain extra practical value under `human_casual` / `human_avg` aim jitter.
3. **Dominant Staples & Homogeneous Stacking:** Watch for any single modifier exceeding `> 50%` of Top-60 Swarm/ST builds (e.g., `Piercing Tip` saturation or `HVY × 7` endgame stacks outshining multi-depth trigger chains).
4. **Single-Target vs. Swarm Collapse:** Verify AoE/Swarm builds do not also dominate Boss TTK (check Napalm/Vortex `1.45×` overlap dampening and trigger cast-time drag).
5. **Defense Pillar Imbalance:** Verify all 4 routes (Armor, Evasion, Energy Shield, Hull) plus **High-Output Plain Cube grids** stay viable (`A/S`-tier at Act 3+) without one pillar eclipsing all others or causing Act 3+ one-shot cliffs on Act-matched gear.
6. **Overcharge & Boss Phase Integrity:** Monitor Overcharge-saturating builds (`> 350 proj/s`); ensure high burst cannot break boss phase transitions, skip escort clears, or cut off the finale loot scoop window.
7. **Sky Event Death Spikes:** Compare death rates on Sky Event waves vs. clean waves; events should raise tension (`+1–2` extra hits), not cause `3×` sudden wipes (especially `Hold the Line` in melee-heavy biomes).
8. **Model-vs-Reality Physics Drift:** Run `npm run playtest:parity` whenever projectile physics, AoE detonation, bounce/pierce/vortex logic, or `balanceAnalyzer.ts` math changes. Investigate any `> 35%` static-vs-live drift immediately — drift alerts catch both live engine exploits (e.g., staggered vortex tick multiplication, proximity shrapnel boss shotgunning) and unmodeled physics bonuses (e.g., top-wall Sawtooth double-taps).

---

## 7. Standard Balance Audit Workflow

Run this exact sequence after any combat, progression, loot, or enemy tuning change:

```bash
# 1. Verify all static invariants & regenerate BALANCE_REPORT.md
npm run balance

# 2. Verify 60Hz Projectile Parity & Model-vs-Reality Drift across all 11 projectiles
npm run playtest:parity

# 3. Run the 5-scenario live 60Hz playtest matrix
npm run playtest -- --acts=1-4 --profile=human_avg --gear=act_matched_b --max-stages=16 --max-deaths=16 --seed=42
npm run playtest -- --acts=1-3 --profile=human_avg --gear=ilvl1_carry --max-stages=12 --max-deaths=12 --seed=42
npm run playtest -- --acts=2-4 --profile=human_avg --gear=undergeared_minus1 --max-stages=12 --max-deaths=12 --seed=42
npm run playtest -- --acts=1-3 --profile=human_casual --gear=act_matched_b --max-stages=12 --max-deaths=12 --seed=101
npm run playtest -- --acts=1-4 --profile=human_ace --gear=act_matched_b --max-stages=16 --max-deaths=16 --seed=202
```

Evaluate results against §§2–6, fix any anomalies or spec drift, lock in a new regression invariant in `scripts/balance.ts` for any newly fixed systemic issue, and clean up temporary `playtest-logs/` if not needed in git.

---

## 8. Revision History

| Skill Version | Game Balance Version | Date | Summary of Changes |
| :--- | :--- | :--- | :--- |
| `1.0.0` | `1.4.0` | `2026-11-29` | Initial codification of Winghound balance-testing values, Act 1–4 target progression curve, handicapped bot & browser-agent rules, event-aware `LOOT_FLOOD` thresholds (`>3` clean / `>4` event), and version-drift self-audit protocol (`>= 3` versions). |
| `1.1.0` | `1.5.0` | `2026-11-30` | Self-audit for 10× gradual level scaling (`Act 1: Lv 1–10`, `Act 2: Lv 11–20`, `Act 3: Lv 21–30` with `+1, +4, +7, +10` stage steps); updated monotonicity rubric (`+5 iLvl > +1 Rarity`), `+1–2` max finale chase rolls, and rescaled `act_matched_b` & anomaly delta thresholds. |
| `1.2.0` | `1.6.0` | `2026-11-30` | Added unique Act 3 (`The Molten Core`, Boss Ignis von Vulcan) & Act 4 (`The Ashen Sanctum`, Boss Lord Purr-dition) progression targets, Act 5+ 4-biome escalation cycle (`Mk.2`/`Mk.3`), `43` scalable archetype coverage (`Soul-Shard Lance`, `On Bounce`, `Magma Mortar`, `Thermal Overpressure`), and Rune Seal / Bone-Cage playtest fidelity. |
| `1.3.0` | `1.7.0` | `2026-12-01` | Codified additive `+Dmg%` × true multiplicative `<1` penalty damage math, stackable Homing angular deflection cap, diminishing-returns Magneto-Snare vortex, reduced weapon drop weights (~14.5% avg) with trigger drought protection, `18%` wave event cadence, tabled Relics/Legendaries (`0%` drops), Act 2/4 enemy upgrades (longer Skitter dash, faster Rakan-hiss, Scratcher Claw-Chain Hook, Purr-dition Crimson Smash), Act-aware Build Evaluator, and full damage/drop telemetry export. |
| `1.4.0` | `1.7.2` | `2026-12-02` | Added 60Hz Projectile Parity & Model-vs-Reality Drift Arena (`npm run playtest:parity`), granular per-projectile/trigger-depth/damage-category/incoming-hazard telemetry with `DPS_MODEL_DRIFT` flag, stage-scaled `buildDevBTierKitForAct(act, stageIndex)` presets, Wave 2 non-boss telegraph staggering, and fixed live Magneto-Snare multi-vortex tick-rate & Flak proximity-shrapnel boss shotgun bugs surfaced by parity testing. |
| `1.5.0` | `1.7.2` | `2026-12-03` | Added Live Human Telemetry Watermark (`last_telemetry_audit_version` / `last_telemetry_audit_date`), hard legacy log cutoff (`min_valid_telemetry_version` synced with `MIN_VALID_TELEMETRY_VERSION` in `src/game/version.ts` to block exporting obsolete pre-patch logs), and Desktop vs. Touch/Mobile audience segmentation rules (§4.3). |
| `1.6.0` | `1.8.0` | `2026-12-03` | Added Gilded Baron Bazaar & exponential Brass Scrip salvage economy (`2.0×/10 iLvls`), Act 2+ Baron escalation & killability tune (`520` base HP), trimmed global weapon drop rates (`WEAPON_DROUGHT_LIMIT=9`), 50% Bazaar Weapon slot (strictly `iLvl <= areaLevel`) + next-Act Special Deal non-weapons (`[actMax+1, actMax+4]`), and locked in Assertion 45 regression coverage. |
| `1.7.0` | `1.16.0` | `2026-12-09` | Self-audit refresh for Endless Dark (`D-1..D-50`, `MDR-0003`), Final Maw (`M-1+`, `MDR-0002`), and 40-stage `v1.15.0` human telemetry audit: rebalanced Defense Cube pillars (`baseArmor 52→68`, `baseEvasion 52→72`, `baseShield 28→24`, `capacitor_link` ES rate `+12%→+8%`) keeping Balanced grids flat while restoring Hull+Armor & Evasion viability; capped `VTX` zone trigger/pulse lifetime by the live 6-vortex pool limit in `balanceAnalyzer.ts`; bumped `BALANCE_VERSION` & `MIN_VALID_TELEMETRY_VERSION` to `1.16.0`. |
