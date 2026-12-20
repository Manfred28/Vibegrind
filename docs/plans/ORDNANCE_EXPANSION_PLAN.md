# Ordnance Expansion, Niche Balance & Schematics — Implementation Plan

- **Status**: Approved direction (Phase 0 & Phase 1 in active implementation)
- **Written against**: `1.17.0` (2026-12-19)
- **Companion decision record**: [`docs/decisions/0011-ordnance-niche-rules-and-schematics.md`](../decisions/0011-ordnance-niche-rules-and-schematics.md)
- **Audience**: the agent or engineer implementing it. Each phase ships as its own PR (see `AGENTS.md`).

This plan has three parts:

1. **Rules** (§1). These are binding for this work *and for every future module*. When the plan and a rule disagree, the rule wins; record any exception in a decision record.
2. **The niche model** (§2–§3). How projectiles are made situational, plus the role inventory that the tests enforce.
3. **Phased work** (§4–§9), with file-level instructions, acceptance criteria and test specifications.

All numbers marked *(prov.)* are starting values. The Phase 0 scenario matrix decides the final values. Never tune a provisional number by feel alone.

---

## 0. Goals and non-goals

**Goals**
- Projectile choice matters: every module is clearly the best answer somewhere, and nothing is the best answer everywhere.
- New archetypes that cover missing roles: control, close quarters, motion and skill, setup and payoff, and full-arena coverage.
- Ice becomes crowd control (freeze, with strong diminishing returns). Lightning becomes the crit-spread lane.
- The Endless Dark (D-1..D-50) gets a persistent goal: **Schematics** that unlock new modules, bought at a shop and also won from Bounties.
- Retire the experimental flag. Nothing new ships behind it, and the existing experimental modules graduate (or merge).
- Balance tooling that matches the 360° arena and stops depending on per-module special cases.

**Non-goals**
- No new defence layer. Armor / Evasion / Energy Shield / Hull plus the cube grid stay the only defensive system.
- No bullet deletion beyond the existing, capped Propwash Chaff.
- No stat-rank (vertical) progression on schematics. Schematics add options, not power.

---

## 1. Binding design rules

Number them in code comments and decision records as `ORD-Rn`.

### ORD-R1 — Niche rule
- Every module has an entry in the **role inventory** (`src/game/moduleRoles.ts`, §3). The entry lists the scenarios it is **strong in** and **weak in**, plus its identity lever.
- A **specialist** must be top-3 in every scenario it claims, and at or below `0.85×` the median in at least one scenario it lists as a weakness.
- A **generalist** sits within `0.90×–1.10×` the median in every scenario. It must **never** rank #1 in a scenario that any specialist claims, and must trail the best claiming specialist there by at least 10%.
- The inventory is enforced by tests (§6). Changing an entry requires a decision record.

### ORD-R2 — Enemy bullets: slow, never remove or redirect
- Player offence must not remove, absorb, reflect or redirect enemy bullets in flight. **The only exception is the existing Propwash Chaff**, which keeps its global cap of `6 clears/s` (`world.chaffClearsThisSec`, `ordnanceCombat.ts`). The cap must never scale with multicast, triggers or fire rate.
- Player offence **may slow** enemy bullets, under these limits:
  - only through a placed zone or line (never through an on-hit effect);
  - **non-stacking**: one slow per bullet, tracked with a flag on `EnemyBullet`;
  - speed floor of `0.60×` the bullet's base speed;
  - the same immunity list as Chaff (`piercesPlayer`, `giant_yarn_ball`, `boss_diamond`, `void_orb`, boss heavies); reuse one shared predicate, `isPlayerInteractionImmune(eb)`, and refactor Chaff to use it too;
  - beams, hazards and set-piece patterns are never slowed.
- Budget: in the `bullet_hell` scenario, slow effects may cut hull damage taken by at most **15%** compared with the same build without them, at equal DPS.

### ORD-R3 — Suppression budget
- Effects that stop enemies from firing (Freeze, Chill fire-rate slow, Impact Plate's fire-cooldown push, knockback that delays firing) share one budget. Against regular mobs they may cut the enemy's shots fired by at most **25%** in any scenario.
- Bosses are never frozen. Boss suppression is capped at the Frostbound effect (§5.1).
- Killing enemies faster does not count against the budget; that is the intended defence.

### ORD-R4 — Defence only flows through existing layers
- A weapon module may feed an existing defence layer (for example Energy Shield recharge rate), but only by **position or state** (such as "an enemy is within 150px"), never per hit or per kill. It must stay inside that layer's existing caps (`defenseCompiler.ts`).
- Weapons never grant damage reduction, invulnerability or new HP pools.

### ORD-R5 — Range risk reads Barnaby, and melee is anchored to Barnaby
- Any damage bonus that rewards closeness or distance reads the **distance from Barnaby to the target at the moment of the hit**, never the projectile's spawn point or distance travelled. (Range Finder's "travelled" bonus is the deliberate long-range counterpart, so it reads travel.)
- **Barnaby-anchored emitters** (Prop-Blade, Repulsor Ring, Contrail Burner, Tail Gunner): when fired by a trigger, they fire **from Barnaby**. A trigger changes *when* they fire, never *where*.
- Each anchored emitter has a per-anchor re-fire cooldown of `0.25s` *(prov.)*. Trigger requests that arrive during the cooldown are dropped, not queued.
- Test: an anchored module fired as a trigger child scores `≤ 1.10×` its direct-fire value (§6.4, G10).

### ORD-R6 — Proc budget
- Per root shot, the number of child volleys (from any trigger, at any depth) and status applications is counted.
- Hard limits: at most **12** child volleys per root shot, and at most **40** status applications per second per root module *(prov.)*.
- These are a test gate (G8), not a runtime clamp, unless the gate cannot be met any other way.
- This one rule replaces the stream of per-module fixes for "pierce/width/AoE × per-contact proc" bugs (Chaff v1, Static Coil v1, Escort grinding, Sawtooth re-fork, Rime Primer on AoE).

### ORD-R7 — Movement, never parking
- No mechanic may reward standing still (Design Bible dodge loop). Motion-scaled modules (Contrail, Slipstream) must do **zero** extra damage at zero speed.

### ORD-R8 — No experimental flag
- New modules unlock either through **campaign Act tiers** (graduated existing modules and reworks) or through **Schematics** (genuinely new archetypes). `isExperimental` and the Settings toggle are removed in Phase 1.

### ORD-R9 — Harness honesty
- Test harnesses place actors by **scenario**, never by projectile type. Delete every `archetype === 'mine' ? … : …` placement branch.
- No module ID may appear inside a scenario definition.
- Coefficients in the static analyzer (`balanceAnalyzer.ts`) that approximate live behaviour come from a generated calibration file (§6.5), not hand edits. A hand-tuned constant needs a comment naming the decision record that justifies it.

### ORD-R10 — Every modifier does something, or says it doesn't
- If a modifier has no effect on a projectile type (for example Pierce on an arc swipe), the Hangar shows **"No effect on <projectile>"** on that socket.
- Prefer a documented conversion (for example Pierce adds arc width on Prop-Blade) when a natural one exists. List every conversion in the module's spec.

### ORD-R11 — Status diminishing returns are per enemy and visible
- Crowd-control statuses with diminishing returns (Freeze, Frostbound) keep their DR state on the enemy, decay on a timer, and show it visually (a frost-crack ring when immune).
- Players must be able to read why a freeze didn't happen.

### ORD-R12 — Secondary damage never recurses
- Damage marked `category: 'secondary'` (cable, discharge, shatter, contrail tick, echo) can never fire triggers, crit-discharge or apply Charge.
- Pools are fixed-size and preallocated (see `engineState.ts` conventions).

---

## 2. Making projectiles situational (design guidance)

Parity tuning cannot create niches. Niches come from three places working together: **what the module does**, **what the content asks**, and **whether the player can see the question coming and respond**. Each new module, and each rework, should use at least two of the levers below.

### 2.1 The encounter axes (what the content can ask)
| Axis | Range of values | Asked by |
|---|---|---|
| Target count | 1 · few · many | bosses, packs, swarms |
| Target durability | fragile · medium · tanky | void mites vs elites vs bosses |
| Distance to Barnaby | contact · standoff (74–330px) · far | divers, brawlers, snipers |
| Spatial spread | clustered · line · surrounding 360° | formations, flank spawns |
| Mobility | static · drifting · fast divers | turrets, patrols, dive packs |
| Armor shells | none · partial · heavy | Act 3+ shells, Endless Dark |
| Bullet density | sparse · curtain | boss specials, Flak Barrage |
| Encounter length | burst (short wave) · sustained (boss) | wave pacing vs boss HP |
| Adds during boss | none · trickle · heavy | Nyx forms, Charybdis |

### 2.2 Levers that create a niche (what the module does)
1. **Time to full value.** DoT, stacking statuses and latches are weak on short-lived fragile swarms and strong on bosses. Instant burst is the reverse. Give each module a deliberate ramp profile.
2. **Overkill and hit size.** Big, slow hits waste damage on fragile targets. Many small hits get eaten by armor shells, because breaking a shell costs every hit. Pick a hit-size profile on purpose. *(Optional content lever, §2.5: a per-hit flat "Plating" trait would sharpen this a lot.)*
3. **Geometry cost.** Travel time, arming delay, minimum range, maximum range, firing direction (forward cone, rear, all directions) and how many can be active at once. A forward-only module should be weak in `ring_360`; an all-directions module should be weak on a lone boss.
4. **Targeting behaviour.** Nearest, highest HP, lowest HP, rear hemisphere, "already statused". Targeting alone separates Tail Gunner from homing rivets.
5. **Saturation caps.** Max active entities (mines, spires, orbs, harpoons) bound pack value without touching single-target damage.
6. **Pilot demand.** Being close (melee), moving (Contrail, Slipstream) or skimming bullets (Skim Capacitor). These niches belong to the *player*, so the bot-driven survival scenarios must measure them.
7. **Dependency.** Enablers (apply a status) and payoffs (consume statuses) are weak alone and strong together. Each payoff must work at a reduced level with only one enabler present.
8. **Conditional multipliers.** "Vs lone target", "vs armored", "vs frozen", "vs Charged". Use them sparingly. A condition the player cannot see is not a niche, it's noise.
9. **Control instead of damage.** Freeze, knockback, pull and fences pay for their control with lower damage and are judged on the combined clear score (§6.3).

**Anti-patterns**
- A niche that only shows in the numbers. If players can't tell why it's good, it isn't a niche.
- A "weak in" that no content ever presents. It then costs nothing.
- Fixing a niche module's weak scenario with a buff. Raise the strong scenario or accept the weakness.

### 2.3 Questions and answers (what the content asks, mapped to answers)
Keep a matrix in `moduleRoles.ts` (exported for tests and docs):

- Every **question** (scenario) needs **at least 2 specialist answers** among projectiles available by the act or depth where that question first appears.
- Every **module** answers at least one question.
- When adding an enemy, mutator or boss phase, tag which question(s) it asks (§2.4). `mob-audit` fails if a stage's question mix has no specialist answer unlocked by that stage.

### 2.4 Intel and switching (letting players respond)
Niches only pay off if players know what's coming and can change loadout cheaply.

- **Threat profile.** Add `getStageThreatProfile(stage)` (`src/game/threatProfile.ts`). It computes weights over the scenario IDs from wave composition, enemy tags, mutators and the boss.
  - Show the top 2–3 as chips on `DescentLaunchBar.tsx`, the Warrant offer card and the Maw console (for example "Divers · Armored").
  - Enemy and mutator definitions get an optional `threatTags: ScenarioId[]` field. Default it from the enemy archetype (snipers → `snipers`, void mites → `divers`, and so on).
- **Hangar role chips.** Show "Strong vs / Weak vs" chips on each module card, generated from the inventory. This also teaches players the system.
- **Cheap switching.** `weaponLoadouts` already remembers slot layouts per chassis. Make sure swapping a whole loadout before launch is one interaction. If it isn't, add a "saved loadout" quick-swap (stretch goal, Phase 2).

### 2.5 Optional content levers (enemy side)
Propose these as separate PRs after Phase 0 data shows a niche isn't showing up:
- **Plating** (Endless Dark D-20+ trait and Bounty mutator): flat per-hit damage reduction on top of shells. It rewards big hits and punishes chip damage.
- **Scatter formations**: waves that spawn spread across the full 360° (rewards Quad Cross, Tail Gunner, Sawtooth).
- **Dive packs** at more depths (rewards Prop-Blade, Repulsor, Mines, Contrail).
- **Long-standoff snipers** (rewards Beam, Lance, Range Finder, Slipstream).

### 2.6 Modifiers must not erase niches
- A modifier moves a projectile **within** one step of its niche, never across the whole matrix. For example, Homing helps a long-range projectile in `snipers`; it must not make it top in `divers`.
- Test: G11 niche retention (§6.4).

---

## 3. Role inventory

**Scenario IDs** (also the test scenarios, §6.2): `boss`, `pack_front`, `ring_360`, `divers`, `armored`, `snipers`, `bullet_hell`, `boss_adds`.

**Roles**: `generalist`, `specialist`, `enabler` (applies a status, judged with its paired payoff), `payoff`, `utility` (control or defence-adjacent, judged on the combined clear score).

Create `src/game/moduleRoles.ts`:

```ts
export type ScenarioId =
  | 'boss' | 'pack_front' | 'ring_360' | 'divers'
  | 'armored' | 'snipers' | 'bullet_hell' | 'boss_adds';

export type ModuleRoleKind = 'generalist' | 'specialist' | 'enabler' | 'payoff' | 'utility';

export interface ModuleRole {
  archetypeId: string;
  role: ModuleRoleKind;
  strongIn: ScenarioId[];   // must be top-3 (specialist) — empty for generalists
  weakIn: ScenarioId[];     // must be <= 0.85x median — empty for generalists
  identity: string;         // one sentence, player-facing
  lever: string;            // which §2.2 lever(s) define it
  pairsWith?: string[];     // enablers/payoffs: archetypeIds judged together
}

export const MODULE_ROLES: Record<string, ModuleRole> = { /* every MODULE_BLUEPRINTS key */ };
```

The draft below is the starting inventory. Phase 0 measures every row. Where reality disagrees, either change the module (preferred) or change the row, with a decision record.

### 3.1 Projectiles (existing)
| Module | Role | Strong in | Weak in | Identity / lever |
|---|---|---|---|---|
| Rivet Bolt `RVT` | **generalist** (reference) | — | — | Reliable long-range crit bolt; the baseline others are measured against |
| Gyro-Glaive | generalist | — | — | Piercing return arc; forgiving all-rounder (reach-limited) |
| Flak Canister `FLK` | specialist | `divers`, `pack_front` | `snipers`, `boss` | Close shotgun with shrapnel (geometry: short range) |
| Incendiary Flare | enabler (fire) | `boss`, `armored` | `ring_360` | Burn DoT ramp (time to value) |
| Arc Spark `ARC` | specialist | `pack_front`, `boss_adds` | `armored`, `snipers` | Chains between clustered foes (spread dependence, small hits) |
| Sawtooth Disc `SAW` | specialist | `ring_360`, `pack_front` | `boss`, `snipers` | Boundary ricochet ramp (geometry) |
| Napalm Canister | specialist | `pack_front`, `boss_adds` | `divers`, `snipers` | Lingering fire zone (static targets) |
| Clockwork Sky-Mine | specialist | `divers`, `boss_adds` | `snipers`, `boss` | Proximity mines; foes come to it (arming, saturation cap) |
| Magneto-Snare `VTX` | utility | `ring_360`, `pack_front` | `boss`, `armored` | Pulls spread foes together (control) |
| Magma Mortar | specialist | `armored`, `pack_front` | `divers` | Heavy splitting shell with Scorch (big hits, travel time) |
| Soul-Shard Lance | specialist | `snipers`, `boss` | `divers`, `ring_360` | Long piercing lance with Sunder (range, forward line) |
| Carbon-Arc Searchlight `RAY` | specialist | `snipers`, `boss` | `ring_360`, `divers` | Instant hitscan with one wall bank |
| Dive-Siren Shell `SRN` | specialist | `boss`, `armored` | `divers`, `ring_360` | Sky-drop artillery with armor shred (delay, single spot) |
| Propwash Chaff `CHF` | utility | `bullet_hell`, `pack_front` | `boss`, `snipers` | Wide wave with capped bullet clearing (the ORD-R2 exception) |

### 3.2 Projectiles (graduating, reworked in Phase 1)
| Module | Role | Strong in | Weak in | Identity / lever |
|---|---|---|---|---|
| Cable-Cutter Bolas `BOL` | specialist | `boss_adds`, `pack_front` | `boss`, `snipers` | Tethers pairs (needs 2+ targets) |
| Clockwork Escort `ORB` | specialist | `divers`, `ring_360` | `snipers`, `boss` | Orbiting guards around Barnaby (anchored, saturation cap) |
| Hoarfrost Needle | enabler (ice) | `divers`, `ring_360` | `armored`, `boss` | Fast Chill stacking → Freeze (control) |
| Cryo-Spire Beacon | utility | `pack_front`, `bullet_hell` | `boss`, `divers` | Planted chill field (control zone) |
| Glacial Pincers | payoff (ice) | `boss`, `pack_front` | `ring_360` | Snap-clap: freezes a chilled target, or shatters a frozen one (burst) |
| Vitriol Ampoule | enabler (acid) | `boss`, `armored` | `ring_360` | Corroded stacks (time to value) |
| Caustic Bellows | specialist | `armored`, `pack_front` | `snipers` | Piercing acid plume that melts shells |
| Blight-Wasp Swarm | payoff (acid) | `snipers`, `boss_adds` | `divers` | Homing hornets that hunt Corroded foes (targeting) |

### 3.3 Projectiles (new, Phases 1–5)
| Module | Role | Strong in | Weak in | Phase |
|---|---|---|---|---|
| Ball Lightning | specialist (lightning) | `pack_front`, `ring_360` | `snipers`, `boss` | 1 |
| Rime Fence | utility (ice) | `divers`, `bullet_hell` | `boss`, `snipers` | 3 |
| Prop-Blade Sweep | specialist (melee) | `divers`, `pack_front` | `snipers`, `boss` | 3 |
| Harpoon Winch | specialist (melee setup) | `snipers`, `boss_adds` | `ring_360` | 3 |
| Contrail Burner | specialist (motion) | `divers`, `ring_360` | `boss`, `snipers` | 4 |
| Slipstream Dart | specialist (skill) | `boss`, `snipers` | `pack_front` | 4 |
| Skim Capacitor | specialist (skill) | `bullet_hell`, `boss` | `pack_front`, `ring_360` | 4 |
| Tail Gunner | specialist (360°) | `ring_360`, `divers` | `boss` | 4 |
| Limpet Charge | payoff (any status) | `boss`, `armored` | `ring_360`, `divers` | 5 |
| Executioner's Bolt | specialist | `boss_adds`, `pack_front` | `ring_360` | 5 |
| Repulsor Ring | utility (anchored) | `divers` | `boss`, `snipers` | 5 |

### 3.4 Supports
Supports are compared against others of the same kind on the **reference payload set** (§6.2.3). Their inventory entry lists the scenarios where they should be the best support of their kind.

| Module | Kind | Role | Strong in / intended job |
|---|---|---|---|
| Heavy Shot, Rapid Fire, Deadeye Lens | modifier | generalist | Flat damage / fire rate / crit magnitude |
| Homing Seeker | modifier | specialist | `snipers`, `ring_360` |
| Piercing Tip | modifier | specialist | `armored`, `pack_front` (line) |
| Ricochet Rim | modifier | specialist | `ring_360` |
| Sniper Choke | modifier | specialist | `boss`, `snipers` |
| Heavy Drift | modifier | specialist | `pack_front` (area) |
| Splitting Fork | modifier | specialist | `pack_front`, `boss_adds` |
| Thermal Overpressure | modifier | payoff (fire) | with burn enablers |
| Corkscrew Rifling | modifier | specialist | `pack_front` sweep |
| Delayed Afterburner | modifier | specialist | `boss` burst |
| Thermite Jacket | modifier | enabler (fire) | — |
| Concussive Rivet | modifier | payoff (armor/sunder) | `armored` |
| Static Coil → **Conductive Coil** | modifier | enabler (lightning) | Phase 1 rework |
| Rime Primer | modifier | enabler (ice) | Phase 1 rework |
| Vitriol Coating, Alkahest Catalyst | modifier | enabler (acid) | merge if G7 fails (§5.4) |
| **Short Fuse** (new) | modifier | specialist | `divers`, `pack_front` (melee) |
| **Range Finder** (new) | modifier | specialist | `snipers` |
| **Impact Plate** (new) | modifier | utility | `divers` (knockback) |
| Double Shot, Triple Fan | multicast | generalist | — |
| 6-Way Nova | multicast | specialist | `ring_360` |
| Wingtip Pods | multicast | specialist | `boss` |
| **Fore-and-Aft** (new) | multicast | specialist | `ring_360`, `divers` |
| **Quad Cross** (new) | multicast | specialist | `ring_360` |
| On Hit, On Kill, Pulse Relay | trigger | generalist | — |
| On Crit, On Expire, On Bounce, On Shatter | trigger | specialist | crit / zone / ricochet / ice builds |
| **On Distance** (new) | trigger | specialist | `snipers` |
| **On Ailment** (new) | trigger | payoff | multi-status builds |

---

## 4. Phase overview

| Phase | Theme | Ships | Depends on |
|---|---|---|---|
| **0** | Balance harness | Scenario matrix, 360° bot, combined score, proc counter, calibration file, role inventory and tests, threat profile data | — |
| **1** | Elements and graduation | Ice freeze rework, lightning Charge and crit spread, Conductive Coil, Ball Lightning, graduate experimental modules, remove the flag | 0 |
| **2** | Schematics | Save v6, Drafting Table Hangar tab, Bounty schematic rewards, descent-map tier callouts, veteran picks, pool gating | 0 (and 1 for the flag removal) |
| **3** | Control and close quarters | Rime Fence, Prop-Blade, Harpoon Winch, Short Fuse, Impact Plate, Fore-and-Aft, anchored-emitter framework | 2 |
| **4** | Motion and skill | Contrail Burner, Slipstream Dart, Skim Capacitor, Tail Gunner, Range Finder, On Distance, Quad Cross | 3 |
| **5** | Payoffs | Limpet Charge, On Ailment, Executioner's Bolt, Repulsor Ring; design spike for Dual-Feed Linker (flow modules) | 4 |

Each phase is one PR, or a small stack, with its own decision record (`0012…`). The release note lists new modules and schematic tiers. Do not start a phase until the previous one's gates are green.

---

## 5. Phase-by-phase instructions

### Phase 0 — Balance harness (no gameplay changes)

**0.1 Shared scenario module.** Create `scripts/lib/scenarios.ts`, used by `playtest.ts`, `comboAudit.ts`, `elementalBalanceAudit.ts` and the new `scenarioAudit.ts`.
- Export `SCENARIOS: Record<ScenarioId, ScenarioDef>`, specified in §6.2.
- Export `setupScenario(world, id, seed)` and `stepScenario(world, id, t, dt)`, which handle actor spawning, movement, respawns and enemy firing.
- Export the pilot modes: `'scripted'` (deterministic strafe, for throughput) and `'bot'` (the existing `HandicappedPilotAI` at `human_avg`, for survival).
- Move `makeDummyEnemy` / `makeArenaEnemy` here as a single helper, and remove the copies.

**0.2 Make the bot fight in the full arena.** In `HandicappedPilotAI` (`scripts/playtest.ts`):
- Replace the fixed `homeY = WORLD_H * 0.78` with a standoff ring. Hold distance `d*` from the primary threat's centroid: `d* = 260px` by default, or the pilot's preferred range for its loadout, computed from the cast plan's effective range (`speed × lifetime`, capped).
- Strafe around the threat at about `0.6 rad/s` *(prov.)*.
- Keep the existing bullet-avoidance forces and edge margins.
- Bosses: keep the current "below the boss" bias, but respect the close-quarters ring rule (don't park above or on top of the boss).
- Add a unit test in `scripts/lib/__tests__` or `src/game/__tests__/pilotAi.test.ts` that the bot's average angle to threats covers more than 180° in `ring_360`.

**0.3 Delete per-archetype placement.** In `simulateParityPlan` (`playtest.ts`) and `simulatePlan60Hz` (`comboAudit.ts`), remove the `archetype === 'mine' / 'glaive' / 'flak'` distance branches and the per-archetype `trackGain`. Both benches now call `setupScenario('boss' | 'pack_front', …)`.
- Expect parity numbers to move. Record before and after in the Phase 0 decision record. Close-range modules will look worse; **that is the point**, and Phase 3 handles it.

**0.4 Metrics.** Add a `ScenarioMetrics` collector (in `scripts/lib/metrics.ts`, hooked through `world` counters that already exist or are added under a `world.metrics` object which is cleared by `clearWorldPools`):
- `damageDealt`, `timeToClear` (packs) or `dps` (boss), `hullDamageTaken` (with a fixed reference defence profile: a mid-tier B-kit cube grid at the scenario's level), `enemyShotsFired`, `contactHits`.
- `childVolleysPerRootShot` (p50, p95, max) and `statusAppsPerSecByRootModule`.
- `freezeUptimeRegular` (share of time regular enemies are frozen), `bulletsSlowed`.
- Add root-shot IDs to `PlayerBullet` (`rootShotId: number`), set when a volley is emitted from the cast plan root and inherited by children. Add the default in `createDefaultPlayerBullet` and the reset in `resetPlayerBulletExperimentalFields` (`AGENTS.md` guardrail).

**0.5 Combined clear score.** In `scripts/lib/metrics.ts`:
```
throughputRatio = moduleThroughput / medianThroughput(scenario, kind)
survivalRatio   = medianHullTaken(scenario, kind) / max(1, moduleHullTaken)
clearScore      = throughputRatio * clamp(survivalRatio, 0.5, 2.0) ^ K_SURVIVAL
K_SURVIVAL = 0.5   (prov.)
```
- Throughput-only scenarios (`boss`, `pack_front`, `armored`, `snipers`, `boss_adds`) use the scripted pilot, so `survivalRatio ≈ 1`.
- Survival scenarios (`divers`, `ring_360`, `bullet_hell`) use the bot.
- **K_SURVIVAL calibration.** Pick K so that the reference generalist build plus one extra Armor cube's worth of incoming-damage reduction scores the same as plus one Heavy Shot. Document the derivation in the Phase 0 decision record.

**0.6 Role inventory.** Create `src/game/moduleRoles.ts` (§3) with every current `MODULE_BLUEPRINTS` key. Add `src/game/__tests__/moduleRoles.test.ts`:
- every blueprint has a role, and every role points to a real blueprint;
- specialists have at least one `strongIn` and at least one `weakIn`, and the two don't overlap;
- generalists have both lists empty;
- the question/answer coverage holds (§2.3) for each Act and Endless Dark band, using the unlock tables.

**0.7 `scenario-audit` script.** Create `scripts/scenarioAudit.ts` and add `"scenario-audit": "tsx scripts/scenarioAudit.ts"` to `package.json`.
- Runs every module × scenario × 5 seeds, applies gates G1–G11 (§6.4), and writes `playtest-logs/scenario-matrix.md` plus `playtest-logs/scenario-matrix.json`. The logs folder is not `public/`, so per `AGENTS.md` it's fine; keep it gitignored.
- Flags: `--kind=projectile|modifier|multicast|trigger`, `--module=<id>`, `--deep` (adds G11 and level 90 runs), `--write-calibration` (§6.5).
- Exits non-zero when a gate fails.

**0.8 Calibration file.** Create `src/game/balanceCalibration.generated.json`, written by `scenario-audit --write-calibration`. It holds, per projectile type, the fitted live/static ratios for `boss` and `pack_front`, plus the contact factors for multicast patterns (`ring`, `fan`, `wingtip`) from live runs.
- `balanceAnalyzer.ts` reads it. Existing bespoke constants (choked-beam 0.45×, brittle AoE 1.55×, ring 0.28, mine overkill caps) are replaced by calibration entries where the calibration covers them. Constants that remain get the decision-record comment that ORD-R9 requires.
- A `balance.ts` assertion fails when any static grade drifts more than 20% from the live calibration. That prompts a regeneration, not a hand edit.

**0.9 Threat profile data.** Create `src/game/threatProfile.ts`:
- Add `threatTags` defaults per enemy kind in `enemies/enemyMeta.ts`, and per mutator in `waveModifiers.ts`.
- Export `getStageThreatProfile(stage)`.
- Unit-test that every enemy kind maps to at least one tag.
- UI chips come in Phase 2.

**0.10 Baseline.** Run the full matrix on `main` and commit **only the markdown summary** to `docs/balance/scenario-baseline-1.17.md` (no raw logs). Open the Phase 0 decision record (`0012`) with the before/after for parity and combo-audit, and the list of inventory rows that currently fail.
- Failing rows are expected. Phase 0 makes G1–G11 **report-only**: the script prints them but exits 0 unless `--strict` is passed.
- Each later phase turns gates to strict for the modules it touches. Phase 5 ends with `--strict` for everything.

**Phase 0 acceptance**
- `npm run lint`, `npm test` and `npm run build` pass, as do all existing audits.
- `npm run scenario-audit` runs in under 6 minutes on CI hardware *(prov.)*.
- No gameplay file changes apart from the metric counters and the `rootShotId` field.

---

### Phase 1 — Elements and graduation

**5.1 Ice → crowd control** (`ordnanceCombat.ts` `applyRimeAndShatter`, `engineState.ts`, enemy update loops, `balanceAnalyzer.ts`, renderers)
- **Chill** (renames the player-facing "Rime"; keep the field names `rimeStacks` / `rimeTimer` internally to avoid churn): each stack gives `−8%` movement speed and `−8%` fire rate (fire cooldown accrues `0.92^stacks` slower), up to 5 stacks. The 5s decay is unchanged.
- **Freeze**: reaching 5 stacks on a non-boss Freezes it. The enemy stops moving, does not fire, and pauses its state timers.
  - Duration: `1.2s` regular, `0.72s` elite, `0.42s` miniboss *(prov.)*.
  - On thaw: `fireCooldown = max(fireCooldown, 0.4)`, and any interrupted telegraph restarts from the beginning, so a freeze never shortens a telegraph.
  - Stacks reset to 0 on freeze.
- **Freeze DR**: new fields `freezeDrLevel` and `freezeDrTimer` on `EnemyUnit`.
  - Each freeze sets `freezeDrTimer = 10s` and increments the level.
  - Durations are multiplied by `[1, 0.5, 0.25]`; at level ≥ 3 the enemy is immune until the timer expires, then the level resets.
  - Show a cracked-frost ring when immune (ORD-R11).
- **Bosses → Frostbound**: 5 stacks gives `1.5s` of 25% slower bullet emission (scales pattern emit timers, never telegraph or hazard timers), then `6s` of Frostbound immunity. Bosses never freeze.
- **Shatter**: a hit on a **Frozen** enemy that crits, or deals `≥ 12%` of its max HP, ends the freeze early and bursts with the existing stored-power formula. The enemy then goes into DR immunity regardless of its level, so it can't be shattered and refrozen in a loop.
  - **Remove** the old rule that a crit on any Rimed target shatters it. The Glacial Pincers clap now **freezes** a target with ≥ 3 stacks, or **shatters** an already-frozen one.
- **On Shatter** (`on_shatter_trigger`): keep the ID. It fires on Shatter only. Update the summary text.
- **Rime Primer** (`brittle_primer`): it grants +1 Chill per hit instead of the Shatter damage bonus, and keeps `+2 Ice Shards` on Shatter. Re-tune it under G1.
- Hoarfrost Needle's fracture splinters trigger on Freeze or Shatter instead of "3+ stacks".
- **Suppression gate**: `freezeUptimeRegular ≤ 0.35` and enemy shots fired at most 25% below baseline (ORD-R3) in every scenario, including the "3× ice multicast" stress build in `comboAudit.ts` Suite B1.
- Unit tests (`src/game/__tests__/cryoFreeze.test.ts`):
  - the DR sequence 1.2 → 0.6 → 0.3 → immune;
  - immunity resets after 10s;
  - bosses never get `frozen`;
  - Shatter ends the freeze and grants immunity;
  - a thaw never fires earlier than 0.4s;
  - an interrupted telegraph restarts.

**5.2 Lightning → crit spread**
- **Charge** status (new fields `chargeStacks` and `chargeTimer` on `EnemyUnit`): lightning hits add 1 stack, max 3, lasting 4s. Lightning hits come from Arc Spark, Ball Lightning and Conductive Coil-modified shots.
- **Discharge**: any **crit** from any source on a Charged enemy arcs to `chargeStacks` nearby enemies within 180px for 35% of the crit damage each *(prov.)*, then consumes the stacks.
  - Discharge damage is `secondary` (ORD-R12): it can't crit, can't apply Charge and can't fire triggers.
  - Use a fixed pool for arc visuals.
- **Conductive Coil** (`static_coil`; keep the ID so saved items survive): applies Charge on hit and keeps `+1` Static Arc jump (down from +2), at `+4%` damage. Update the summary.
- **Ball Lightning** (new projectile, `projectileType: 'ball_lightning'`): a slow orb (`140px/s`, `3.0s` lifetime) that zaps up to 2 nearest enemies within `120px` every `0.30s` for `0.45×` damage. Zaps can crit and apply Charge. Max 3 active (extras despawn the oldest), pierce is infinite, it ignores walls.
  - Modifier conversions (ORD-R10): Pierce adds a zap target; Bounce adds a re-aim on expiry; Homing steers the orb.
  - It is a campaign unlock (Act 2), not a schematic, because it completes an existing element.
- The physical crit lane (Rivet, Deadeye Lens, Sniper Choke) is unchanged: crit *size*. Lightning is crit *spread*. G7 must show Deadeye-on-Rivet and Conductive-on-Arc do not dominate each other.

**5.3 Graduate the experimental modules** (`catalog.ts`, `campaign.ts`, `SettingsModal.tsx`, `useWinghoundEngine.ts`, `bazaar.ts`, `types.ts`, `saveMigration.ts`)
- Remove `isExperimental` from every blueprint.
- Fold `EXPERIMENTAL_UNLOCK_TIERS` into the standard act unlock tables, keeping each module's act.
- Remove the `experimentalOrdnance` / `experimentalMythics` settings and the "Experimental Ordnance Lab" UI.
  - **Mythics**: check what `experimentalMythics` gates before removing it. If the mythic aspects aren't ready, keep that one toggle under a dev-only section and say so in the decision record.
- Remove the `experimentalOrdnance` parameter from `generateBazaarSession` and its callers.
- Keep `experimentalOrdnance` readable in old saves: ignore it and drop it in the next migration step. **Bump `CAMPAIGN_SAVE_VERSION` only if `CampaignSaveState` changes**; the setting may live in `SavedProgress` or settings storage. Follow `AGENTS.md`.
- Rename Suite C in `comboAudit.ts` from "Experimental vs Standard" to "New/Reworked Module Power Audit", and point it at the inventory instead of the experimental list.
- Update `tutorialTriggers.ts` if any tutorial references the flag.

**5.4 Corrosive supports.** If G7 shows Vitriol Coating and Alkahest Catalyst dominate each other, or overlap fully, merge Alkahest into Vitriol Coating:
- add a save migration step that converts `alkahest_catalyst` module items to `vitriol_coating`, keeping item level, rarity and affixes;
- remove the blueprint;
- add a decision record.

Otherwise give Alkahest a distinct niche (for example only Hull Boil acceleration for `boss`).

**Phase 1 acceptance**
- `scenario-audit --strict --module=<each touched module>` passes.
- `elemental-audit`, `combo-audit`, `trigger-audit`, `mob-audit`, `boss-audit` and `balance` pass.
- Updated `DESIGN_BIBLE.md` section "Elements" (Fire = burn ramp, Lightning = crit spread, Ice = control, Acid = vulnerability).
- Decision record 0013.

---

### Phase 2 — Schematics (Endless Dark progression)

**Model.** Create `src/game/schematics.ts`:
```ts
export interface SchematicDef {
  id: string;                 // 'schem_prop_blade'
  archetypeId: string;        // MODULE_BLUEPRINTS key
  tierDepth: 5|10|15|20|25|30|35|40|45|50;
  price: number;              // Brass Scrip, computed by getSchematicPrice
}
export const SCHEMATICS: SchematicDef[];
export function getUnlockedSchematicTiers(save): number[];      // via cleared 'dark-N'
export function isModuleInDropPool(archetypeId, save): boolean; // the ONLY pool gate
export function getSchematicPrice(def): number;
```

> **Shipped 2026-12-20 (decision record 0012), with two changes from this draft:**
> 1. The tiers were seeded with existing modules rather than left empty: the Ice and Acid families plus Searchlight, Magneto-Snare, Delayed Afterburner and Clockwork Escort moved out of the campaign into D-5..D-45 (see `SCHEMATICS` in `src/game/schematics.ts`). The campaign keeps physical, Fire and Lightning ordnance. §5.3's "fold into campaign act tiers" is superseded for those 14 modules.
> 2. Cable-Cutter Bolas was cut; saved Bolas items convert to Arc Spark on load.
> 3. No module copy on acquisition, no shelving, and no duplicate Scrip refunds: a warrant pays an unowned substitute or nothing (decision record 0012). The `shelved`, copy and refund items below are superseded.
> The rows below are where the Phase 3–5 archetypes go when they land (appended to the seeded tiers; D-50 is still empty). Veteran picks are tracked per schematic id (`seenSchematicIds`), not per tier depth.

**Tier table for new archetypes** (each phase adds its rows as its modules land):

| Depth | Schematics |
|---|---|
| D-5 | Fore-and-Aft, Impact Plate |
| D-10 | Prop-Blade Sweep, Short Fuse |
| D-15 | Harpoon Winch, Rime Fence |
| D-20 | Contrail Burner, Range Finder |
| D-25 | Tail Gunner, Quad Cross |
| D-30 | Slipstream Dart, On Distance |
| D-35 | Skim Capacitor |
| D-40 | Limpet Charge, On Ailment |
| D-45 | Executioner's Bolt |
| D-50 | Repulsor Ring (and later Dual-Feed Linker, if the spike is approved) |

Ball Lightning and all graduated modules are **not** schematics (§5.2, §5.3).

**Save** (`types.ts`, `saveMigration.ts`): bump `CAMPAIGN_SAVE_VERSION`. Add:
```ts
schematics?: {
  owned: string[];       // schematic ids
  shelved: string[];     // owned but excluded from drops/Bazaar
  veteranPicks: number;  // free claims remaining
  seenTierDepths: number[];
}
```
- The migration sets `owned: []`, `shelved: []`, `seenTierDepths: []`, and `veteranPicks` = the number of tiers whose `dark-${tierDepth}` is already in `clearedStageIds`. Phase 2 has no schematic rows yet, so compute the picks lazily: count only tiers that **have** schematics. When a later phase adds rows to an already-cleared tier, grant one pick per newly populated cleared tier. Track this with `seenTierDepths`.
- Sanitize unknown IDs on load, as `sanitizeWarrantBoard` does.
- Tests in `saveMigration.test.ts` cover: a fresh save; a D-0 save; a D-50 save; a Maw/Eternal Light veteran; and a later tier population granting exactly one pick.

**Drop pool gating**
- Every place that picks module archetypes for drops, Bazaar shelves, Swap Table outputs, Forge "random module" results, warrant tool pools that output modules, and dev kits must go through `isModuleInDropPool`. Grep for the module pool getters in `catalog.ts` and every consumer.
- A schematic module is in the pool only if it is owned and not shelved. Non-schematic modules always are.
- Add a test that every pool consumer respects the gate. Iterate the consumers explicitly; a source-grep test is acceptable as a backstop.

**Drafting Table shop** (`src/components/hangar/DraftingTable.tsx`, a new **Hangar tab** alongside `Weapons | Defense | Forge` — confirmed in planning):
- Lists tiers. Locked tiers show their depth and silhouettes (names visible, so players know what they're working toward).
- Unlocked, unowned schematics show the price in Scrip, plus the module's role chips and identity from `moduleRoles.ts`.
- **Buying** subtracts Scrip, adds to `owned`, and grants **one copy of the module at the player's frontier item level**, at a fixed mid rarity (use the rarity Endless Dark drops produce at their median). The copy is exempt from Calibration Lag on arrival because it's at frontier level.
- A **veteran pick** claims any unlocked schematic for free.
- A **Shelve / Unshelve** toggle sits on owned schematics.
- **Pricing**: `getSchematicPrice` targets about **3.5 depth clears' worth of Scrip at the tier's depth** *(prov.)*, using the existing Scrip income model.
  - Add a `balance.ts` assertion that this stays within 3–4.5 clears per schematic, at the A-tier build's clear rate.
  - Tiers with 2 schematics take about 7 clears, so the next tier is always in reach.

**Bounty schematic rewards** (`bounties.ts`, `warrantBoard.ts`, `bountyRewards.ts`, `WarrantBoardModal.tsx`):
- A warrant offer may advertise **one schematic** as a guaranteed reward (new field `advertisedSchematic?: string` next to `advertisedTools`).
- About 20% of offers *(prov.)*, only on Endless Dark, Maw and Eternal Light contracts.
- Candidates: unowned schematics from unlocked tiers **or the next locked tier** (early access, the reason to take bounties).
- If the player buys the schematic before the payout, convert it to 100% of its price in Scrip.
- Stamp it on the debrief alongside tools.
- Tests: the offer never advertises an owned schematic; payout is idempotent; duplicate → Scrip conversion; next-tier early access is granted without unlocking the rest of that tier.

**Descent map**
- `DescentLaunchBar.tsx` shows "Next schematics: D-25 · Tail Gunner, Quad Cross" plus the threat profile chips (§2.4).
- The descent map marks tier depths with a small blueprint pin.

**Phase 2 acceptance**
- Save migration tests pass, and old saves load.
- `npm run balance` includes the pricing assertion.
- `bounty-audit` shows writ economics unchanged within ±5% (schematics are an extra, not a replacement).
- Decision record 0014.

---

### Phase 3 — Control and close quarters

**Anchored-emitter framework** (`ordnanceCombat.ts`, `chainCompiler.ts`, `types.ts`)
- Add `anchor: 'projectile' | 'barnaby'` to the compiled cast node, derived from the projectile type.
- In `emitCastNode`: if `anchor === 'barnaby'`, the origin is always the player's position, even for trigger children.
- Per-anchor re-fire cooldown lives in a fixed array on the world, keyed by cast-node ID; drop requests made during cooldown (ORD-R5).
- `balanceAnalyzer.ts`: anchored children get no "spawns at target" bonus.

**Rime Fence** (projectile `'rime_fence'`, schematic D-15)
- Plants a line segment **perpendicular to the aim** at the aim point, clamped to `≤ 300px` from Barnaby. Length `150px`, lasts `3.0s`, max 2 active (oldest despawns).
- **Enemies** cannot cross it: regular and elite movement is blocked (they slide along it); minibosses and bosses ignore it.
- Enemies touching it gain +1 Chill every `0.5s`.
- **Enemy bullets** crossing it are slowed to `0.60×` their speed for the rest of their life, once only (`EnemyBullet.fenceSlowed`), with the shared immunity predicate (ORD-R2). Slowed bullets get a frost tint.
- Damage: low (`0.35×` the Rivet reference per contact tick, `0.5s` tick).
- Conversions: AoE → length; Lifetime → duration; Multicast → parallel fences offset 40px (shares the max-2 cap); Pierce/Bounce/Homing → no effect (ORD-R10).
- Register it in `HAZARD_REGISTRY` only if it behaves like a hazard. Otherwise give it a dedicated pool with depth-ordered rendering **below** enemy bullets (Design Bible 60–30–10).
- Gates: ORD-R2 budget (≤ 15% hull reduction in `bullet_hell`), ORD-R3 budget, G1–G7.

**Prop-Blade Sweep** (projectile `'prop_blade'`, anchored, schematic D-10)
- A `140°` arc centred on the aim, radius `110px`, swing `0.12s`. It hits each enemy once per swing.
- Damage multiplier from Barnaby's distance `d` to the target: `lerp(1.35, 0.85, clamp((d − 40) / 70, 0, 1))` *(prov.)*.
- **Knockback**: regular `60px`, elite `20px`, miniboss and boss `0`. Counts toward ORD-R3.
- **Proximity Ward** (ORD-R4): while any enemy is within `150px` of Barnaby, Energy Shield recharge rate is `+25%`, applied as a multiplier inside the existing ES rate cap. No ES means no effect.
- Conversions: Pierce → `+10°` arc per point; AoE → radius; Speed → swing speed; Bounce/Homing → no effect; Multicast → extra swings staggered `0.06s` (not extra arcs).
- Destroys **no** bullets (ORD-R2).

**Harpoon Winch** (projectile `'harpoon'`, schematic D-15)
- Harpoon flies at `700px/s` to a maximum of `380px`. On hit it latches for `2.2s`; max 2 active.
- Regular enemies are reeled toward Barnaby at `220px/s`, stopping `90px` away. Elites are reeled at half speed. Minibosses and bosses are not moved: instead a **Leash** damage-over-time ramps `+15%/s` while Barnaby stays within `220px`, and breaks beyond `320px`.
- The cable deals `0.25×` damage every `0.25s` to other enemies crossing it (secondary, ORD-R12).
- Uses the Barnaby-distance rule for the Leash ramp.
- Conversions: Pierce → latch a second target on the same line; Speed → reel speed; others standard.

**Short Fuse** (modifier, schematic D-10)
- Lifetime `×0.5`, speed `×0.9`, and `+40%` damage × proximity, where proximity = 1 at `d ≤ 120px` and falls linearly to 0 at `260px` (Barnaby distance at hit, ORD-R5).
- On anchored projectiles the lifetime part has no effect; say so.

**Impact Plate** (modifier, schematic D-5)
- `+12%` damage. Knockback `40px` on regular enemies. On hit, pushes a regular enemy's fire cooldown back by `+0.25s`, once per enemy every `2s`. Counts toward ORD-R3.

**Fore-and-Aft** (multicast, `castPattern: 'fore_aft'`, schematic D-5)
- One shot forward plus one rearward at `0.6×` damage. Stacking adds a rear shot (rear fan).
- Single-target contact factor: comes from calibration; expect about 0.6.

**Phase 3 acceptance**
- G10 (anchored trigger child ≤ 1.10× direct) passes for Prop-Blade.
- G1–G9 strict for every Phase 3 module.
- `trigger-audit` includes Prop-Blade and Harpoon as payload and as carrier.
- Decision record 0015.

---

### Phase 4 — Motion and skill

**Contrail Burner** (projectile `'contrail'`, anchored, schematic D-20)
- Emits a trail segment every `24px` of Barnaby movement. Each segment lasts `2.2s`, is `22px` wide, and ticks every `0.25s`. The segment pool is capped at 60.
- Fire rate scales the per-segment damage, not the segment rate (segments depend only on movement, ORD-R7).
- Triggers fire from segments at a `0.22` proc coefficient with a `0.45s` per-segment ICD, matching the existing zone-trigger rules.
- Conversions: AoE → width; Lifetime → duration; Multicast → parallel trails `±18px` at `0.7×` each; Pierce/Bounce/Homing → no effect.

**Slipstream Dart** (projectile `'slipstream'`, schematic D-30)
- Inherits `60%` of Barnaby's velocity. Damage `× (1 + 0.6 × v / vMax)`. Zero bonus at zero speed (ORD-R7).
- Judged with the **bot** pilot in every scenario, because the scripted pilot misrepresents it.

**Skim Capacitor** (projectile `'skim_capacitor'`, schematic D-35)
- Each skim (`EnemyBullet.skimmed` transitions to true, one charge per bullet) adds 1 charge, with a global cap of 8 per second. It also gains 1 charge every `0.5s` passively.
- At 10 charges it fires a heavy bolt at the aim for `9×` base damage *(prov.)*.
- Between bolts it fires nothing: Pulse Relay and On Expire carry from the bolt.
- Skim detection already exists (`d757c07`); reuse it and do not widen the skim band for this.

**Tail Gunner** (projectile `'tail_gunner'`, anchored, schematic D-25)
- Targets the nearest enemy in the rear 180° relative to the aim; fires straight back if none. Light built-in homing (`8°/s`). `0.7×` Rivet-reference damage.

**Range Finder** (modifier, schematic D-20)
- `+12%` damage per 100px travelled, capped at `+48%`; `−10%` fire rate.

**On Distance** (trigger, schematic D-30)
- Fires the next socket every `200px` travelled, at most 3 times per projectile. Normal trigger drag and depth attenuation apply.

**Quad Cross** (multicast, `castPattern: 'cross'`, schematic D-25)
- 4 shots at 90° intervals, rotated to the aim. Stacking adds a 45°-offset second cross at `0.7×`.

**Phase 4 acceptance**
- G1–G9 strict.
- The bot-driven scenarios include all of Contrail, Slipstream and Skim with **two bot profiles** (`human_casual`, `human_avg`). A skill module must not fall below the G1 floor on `human_casual` (no dead weight for average players).
- Decision record 0016.

---

### Phase 5 — Payoffs

**Limpet Charge** (projectile `'limpet'`, schematic D-40)
- Sticks to the enemy it hits and detonates after `2.0s`, or immediately when a 3rd limpet lands on that enemy.
- `+20%` damage per **distinct** status on the target (burn, Scorched, Sunder, armor broken, Corroded, Chill/Frozen, Charge), capped at `+100%`.
- One enabler present must yield at least `1.0×` the median in `boss` (§2.2 lever 7).

**On Ailment** (trigger, schematic D-40)
- Fires when any stackable status on an enemy reaches its maximum (Chill → Freeze, Corroded 5, Charge 3, Sunder at max).
- Per enemy, per status ICD `1.0s`. Counts toward G8.

**Executioner's Bolt** (projectile `'executioner'`, schematic D-45)
- Executes regulars below `12%` HP and elites below `8%`; executions count as kills (On Kill fires).
- Minibosses: no execute. Bosses: `+25%` damage below 30% HP.
- `0.7×` fire rate, high per-hit damage.

**Repulsor Ring** (projectile `'repulsor'`, anchored, schematic D-50)
- An expanding ring from Barnaby (`0 → 240px` over `0.35s`) that hits each enemy once.
- Knockback `90px` regular, `30px` elite, `0` boss. Modest damage. ORD-R3 budget applies.

**Dual-Feed Linker (spike only).** Write a design spike (`docs/plans/FLOW_MODULES_SPIKE.md`) for a new `flow` module kind, per `BACKLOG.md` §11, covering compiler changes, Hangar UI and balance gates. **Do not implement** without approval.

**Phase 5 acceptance**
- `scenario-audit --strict` passes for **all** modules (inventory fully enforced).
- Decision record 0017.

---

## 6. Test implementation specification

### 6.1 Principles
- The **live 60Hz sim is the source of truth**. The static analyzer is a fast approximation that must stay within the calibration tolerance (§6.5).
- Scenarios are content-shaped and module-agnostic (ORD-R9).
- Use seeds (5 by default) and medians. Report p10/p90 when the spread is above 20%.
- A gate failure blocks the PR unless it is listed in that phase's decision record as an **accepted exception** with a revisit trigger.

### 6.2 Scenario definitions (`scripts/lib/scenarios.ts`)
All at level 55, Ace rarity, 8-slot reference weapon, `20s` (boss) or `30s` (packs) *(prov.)*. Enemy HP is relative to `swarmHp = 220 × levelScale`.

| ID | Actors and movement | Pilot | Primary metric |
|---|---|---|---|
| `boss` | One boss (radius 52) drifting near the top as today (sin ±165px x, ±18px y). Barnaby holds 300px below, strafing | scripted | DPS |
| `pack_front` | 8 medium enemies (1.0× HP) clustered inside a 120px circle, centred 260px from Barnaby in the aim direction, drifting ±30px. Respawn in place on death | scripted | time-to-clear per pack, over 30s |
| `ring_360` | 12 fragile enemies (0.5× HP) evenly spaced 180–300px around Barnaby, orbiting slowly. Respawn at a random edge and walk in to a standoff | bot | time-to-clear plus hull damage |
| `divers` | 10 fast divers (0.6× HP, 260px/s) entering from random edges, diving to contact, retreating, re-diving. Contact deals damage | bot | time-to-clear plus hull damage plus contact hits |
| `armored` | 4 heavies (2.5× HP, armor shell = 60% of total), 240px away, slow drift | scripted | time-to-clear |
| `snipers` | 5 stationary enemies at 420–520px across a 160° arc, firing aimed shots every 2s | scripted for throughput, bot for survival | time-to-clear plus hull damage |
| `bullet_hell` | One boss emitting a dense synthetic curtain (rotating spiral plus aimed fans, built from existing enemy bullet styles, including some immune styles) | bot | DPS plus hull damage |
| `boss_adds` | `boss` plus 6 medium adds trickling in from edges every 3s | scripted | boss DPS and add time-to-clear, combined 50/50 |

**6.2.1 Reference defence profile**: a fixed B-tier cube grid at level 55 (reuse the `buildDevBTierKitForDarkDepth` defence side at the matching depth). Use the same profile for every module.

**6.2.2 Projectile harness**: `3× + HVY + [PROJECTILE]` direct, plus `[PROJECTILE] → HIT→ + 3× + RVT` as a carrier. Both are scored; carrier scores feed G8 and G10 only.

**6.2.3 Support harness (reference payload set)**: each support is run on 5 payloads (Rivet, Flak, Arc, Napalm, Lance) as `3× + [SUPPORT] + [PAYLOAD]`. Its scenario score is the geometric mean across payloads. Triggers use `[PAYLOAD] → [TRIGGER] + 3× + RVT`.

### 6.3 Scores
- `clearScore` per module per scenario (§0.5).
- Medians are taken **within the same kind**. For projectiles, the median excludes `utility` modules from throughput medians but includes them in clear-score medians.

### 6.4 Gates (in `scenarioAudit.ts`)
| Gate | Rule | Applies to |
|---|---|---|
| **G1 Power** | Geometric mean of `clearScore` across all 8 scenarios is between `0.85` and `1.15` | all |
| **G2 Peak** | Specialist: every `strongIn` scenario ≥ `1.20` and top-3 within its kind. Generalist: every scenario in `[0.90, 1.10]` | specialists, generalists |
| **G3 Ceiling** | No scenario > `1.60` | all |
| **G4 Weakness** | Every `weakIn` scenario ≤ `0.85` | specialists, payoffs, utility |
| **G5 Niche protection** | In each scenario, rank #1 lists that scenario in `strongIn`; any generalist trails the best claiming specialist by ≥ 10% | all |
| **G6 Declaration honesty** | Measured top-3 and ≤ 0.85 scenarios match the inventory; a scenario that is undeclared but measured ≥ 1.35 is a failure (a hidden niche means the inventory is wrong) | all |
| **G7 Non-dominance** | No pair A, B of the same kind where A ≥ 1.05 × B in all 8 scenarios | all |
| **G8 Proc budget** | ≤ 12 child volleys per root shot at p95; ≤ 40 status applications/s per root module (ORD-R6) | all, on the carrier harness |
| **G9 Suppression and bullets** | `freezeUptimeRegular ≤ 0.35`; enemy shots fired ≥ 75% of baseline; slow effects cut `bullet_hell` hull damage by ≤ 15% at equal DPS | control / ice / anchored modules |
| **G10 Anchored triggers** | Anchored module as a trigger child ≤ `1.10×` its direct-fire `clearScore` | anchored modules |
| **G11 Niche retention** (`--deep`) | With each of 3 support packages (damage: HVY+RPD; homing: HOM+PRC; area: FRK+DRF), each specialist stays top-3 in at least one `strongIn` scenario, and no package moves a generalist to #1 anywhere | specialists, generalists |

Enablers and payoffs are judged **as pairs** (`pairsWith`). Each also runs alone, where only G1 (at a relaxed floor of `0.75`) and G3 apply.

### 6.5 Calibration
- `npm run scenario-audit -- --write-calibration` regenerates `src/game/balanceCalibration.generated.json`.
- A `balance.ts` assertion compares the static analyzer against the calibration for every projectile in `boss` and `pack_front`; more than 20% drift fails with the message "regenerate calibration".
- The calibration regenerates in the same PR as any change to projectile physics or the harness.

### 6.6 Unit tests (Vitest, `src/game/__tests__/`)
- `moduleRoles.test.ts`: inventory completeness and coverage (§0.6).
- `cryoFreeze.test.ts`: DR, boss immunity, Shatter, thaw timing (§5.1).
- `lightningCharge.test.ts`: Charge stacking and decay; Discharge consumes stacks; Discharge cannot crit, apply Charge or trigger.
- `bulletSlow.test.ts`: once only; floor `0.60×`; shared immunity predicate; Chaff uses the same predicate; no removal path exists outside Chaff (assert that `enemyBullets` deactivation by player code only happens in the Chaff branch, with a test spy on the deactivation helper).
- `anchoredEmitters.test.ts`: trigger children originate at Barnaby; cooldown drops requests.
- `rangeRisk.test.ts`: Short Fuse and Prop-Blade read Barnaby distance; a trigger child spawned at the target gets no proximity bonus when Barnaby is far away.
- `schematics.test.ts`: tiers unlock from cleared depths; pool gate respected by every consumer; purchase grants frontier item level; veteran picks; shelving; bounty advertising and duplicate conversion.
- `threatProfile.test.ts`: every enemy kind and mutator maps to at least one tag; known stages produce the expected top tags.

### 6.7 CI and `AGENTS.md` updates
Add to `AGENTS.md` → Required Verification:
- `npm run scenario-audit` when touching modules, projectiles, triggers, statuses, enemies or waves (`--strict` from Phase 5 on).
- When changing module behaviour, regenerate the calibration in the same PR.

Add to `AGENTS.md` → Architecture Guardrails:
- Role inventory (`src/game/moduleRoles.ts`): every module needs an entry; changing it needs a decision record.
- Enemy bullets: player code may slow (zone, once, ≥ 0.60×) but never remove or redirect them; Chaff is the only exception (ORD-R2).
- Barnaby-anchored emitters and range-risk bonuses read Barnaby's position (ORD-R5).
- Module drop pools go through `isModuleInDropPool` (`src/game/schematics.ts`).

---

## 7. Process for every future module

Update `skills/winghound-module-design/SKILL.md` to v2.0 with this checklist, replacing the old 4-layer protocol's parity bands with the scenario gates:

1. **Pick the niche first.** Write the `ModuleRole` entry (strong, weak, lever) **before** any code. Check the question/answer matrix: does this add a second answer to a thin question, or a fourth answer to a crowded one? Prefer thin questions.
2. **Use two or more levers** from §2.2. Name them in `lever`.
3. **Check the rules**: ORD-R2 (bullets), R3 (suppression), R4 (defence), R5 (range and anchor), R7 (motion), R10 (modifier conversions), R12 (secondary damage).
4. **Choose how it unlocks**: a reworked or element-completing module goes into a campaign act tier; a new archetype becomes a schematic tier. Never put it behind a flag.
5. **Wire it up**: blueprint, compiler, analyzer, runtime pools, renderer, icon, formatting, inventory, schematic row (if any), threat tags (if it's enemy content).
6. **Test it**: unit tests for its rules, then `scenario-audit --strict --module=<id>`, then `combo-audit` and `trigger-audit`, regenerate the calibration, and run the full `AGENTS.md` list.
7. **Write a decision record** with the scenario row before and after.
8. **Read telemetry after release.** If the pick rate in its niche is low but the numbers pass, the problem is legibility or intel (§2.4), not numbers. Fix the UI or chips before re-tuning.

**When an enemy, mutator or boss phase is added**: give it `threatTags`, and confirm `mob-audit` coverage (§2.3) still has at least 2 specialist answers unlocked by that stage.

---

## 8. Documents to update along the way
- `DESIGN_BIBLE.md`: Elements section (Phase 1); "Ordnance Roles and Niches" section summarising §2 and linking to `moduleRoles.ts` (Phase 0).
- `skills/winghound-module-design/SKILL.md` (Phase 0: v2.0) and `skills/winghound-balance-testing/SKILL.md` (Phase 0: scenario audit).
- `BACKLOG.md` §11: mark Formation (Fore-and-Aft, Quad Cross) and Flow (spike) progress.
- `ROADMAP.md`: one entry per shipped phase.
- `docs/decisions/README.md`: register 0012–0017 as they land.

---

## 9. Risks and open questions
- **K_SURVIVAL** decides how control is valued. If it's too high, control modules creep into top tier everywhere; G3 and G7 catch that, but re-check K each phase.
- **Scenario runtime**: if `scenario-audit` grows past about 10 minutes, split it into `--fast` (3 seeds, 15s) for PRs and full for release branches.
- **The bot as judge**: skill modules (Slipstream, Skim, Contrail) depend on bot quality. Keep both `human_casual` and `human_avg` results, and corroborate with human playtest logs before strict-gating them.
- **Freeze feel**: frozen enemies that thaw and fire instantly feel unfair; the 0.4s thaw cooldown and telegraph restart exist for this. Playtest specifically.
- **Schematic economy**: if Scrip is already abundant at depth, 3.5 clears per schematic may feel trivial. The pricing assertion uses the live income model; revisit after the first telemetry window.
- **Resolved**: Drafting Table lives as a new Hangar tab alongside Weapons, Defense, and Forge.
