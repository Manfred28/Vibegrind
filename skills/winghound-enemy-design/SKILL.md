---
name: winghound-enemy-design
description: Design constitution and implementation checklist for authoring and iterating Winghound regular mobs, elites, Endless Dark Tier-2 variants, and Stage Minibosses. Enforces feline-first visual identity, anti-clone mechanical differentiation, D–S target difficulty calibration corroborated by telemetry, and automated mob-audit verification. Use whenever designing, reworking, or auditing any non-boss enemy archetype.
---

# Winghound Regular Mob & Miniboss Design Skill

Use this skill whenever designing, reworking, or auditing **regular mobs, Elites, Endless Dark Tier-2 variants, or Stage Minibosses** in *Winghound*. Marquee Act-finale bosses (`boss_zeppelin`, `boss_arachne`, `boss_ignis`, `boss_purrdition`, `boss_nyx_void`, and future Act 5+ bosses) are governed by `skills/winghound-boss-design/SKILL.md`.

Every roster change—mob **or** boss—must also update **`ENEMY_ROSTER_AUDIT.md`** (the living evaluation matrix across all enemies) and **`DESIGN_BIBLE.md §4.4`** (the living asset craft register).

---

## 1. Core Mob Design Principles

1. **Unmistakable Feline-First Identity (`70/30` Critter Over Craft)**:
   - Every enemy must read as a **cat** at a glance in motion on the 60fps canvas—prominent ears, muzzle/whiskers, slit eyes, paws/claws, tail, and breed silhouette.
   - Follow **Breed = Role Silhouette** (e.g., sleek Siamese/Sphynx for fast flankers/snipers, chonky Calico/Tortie/Maine Coon for heavy anchors).
   - **Act Progression ("Less Plane, More Fantasy")**: Act 1 (*Twilight Airspace*) blends 1930s aviation gear with cat pilots; deeper Acts (Caverns, Molten Core, Ashen Sanctum, Endless Dark) must lean into elemental/fantasy feline anatomy and biome-native silhouette features rather than reskinned planes.
   - **Sprite Orientation Contract**: Regular enemy rasters must be painted top-down overhead facing straight **DOWN (6 o'clock)** (avoid upright portrait poses or upside-down raw sprites that force render hacks).
2. **Concrete "Plan to Kill Barnaby"**:
   - Every combat mob must threaten Barnaby's baseline flight speed (`290 px/s`). If you cannot state *how this unit pressures a moving player* in one sentence, redesign it before writing code.
   - Avoid unintentional **stand-still center safe spots** (such as unbacked 2-bullet forks that straddle a stationary player without crossfire or follow-up pressure).
3. **Fair, Readable Telegraphing**:
   - High-speed projectiles, dashes, blinks, hooks, and delayed AoE zones must telegraph cleanly (`0.38s–0.55s` for regular mobs, staggered across the squad via `tryClaimMobTelegraphWindow(...)` so squads don't fire simultaneous unavoidable spikes).
   - Never telefrag: blink/teleport mobs must enforce a strict minimum arrival distance (`>= 135–150px` from Barnaby).

---

## 2. Mandatory Mob Identity Card (Before Writing Code)

Before adding or reworking any mob in `src/game/enemies/`, complete its **Mob Identity Card**:

| Field | Requirement |
| :--- | :--- |
| **Origin Act & Theme Fit** | Which Act/realm owns this mob, and how do both its **asset** and **attack visuals** embody that biome's gimmick? |
| **Tactical Role** | Fodder/Skirmisher, Specialist/Disruptor, or Heavy/Anchor (plus Utility/Loot for non-combat units). |
| **Target Difficulty (`D`–`S`)** | Intended threat tier relative to its origin Act (see §4 rubric) + whether threat is **Direct** or **Indirect/Zoning**. |
| **Movement & Positioning** | How does it inhabit the arena? (e.g., *sine-weave*, *wall-to-wall cruise*, *high perch*, *chase-and-lunge*, *blink-flank*, *orbital stalker*). |
| **Attack Pattern & Telegraph** | Concrete geometry & hazard (e.g., *crossing twin-scythes*, *sweeping flame curtain*, *sticky slow webs*, *delayed rune seals*, *splitting gravity orbs*). |
| **Player Dodge Ask** | What exact pilot input does it demand? (e.g., *micro-tap weave*, *cross a locked lane*, *bait a lunge*, *escape a pull*, *burst-kill before zone stacks*). |
| **Closest Cousin & Anti-Clone Proof** | Name the most similar existing mob in `ENEMY_ROSTER_AUDIT.md` and state the **2+ axes** on which this mob differs (see §3). |
| **Miniboss & Tier-2 Twist** | What distinct mechanical escalation happens when promoted to a Stage Miniboss (`isMiniboss`) or Endless Dark T2 veteran (`isTier2`)—beyond just `+HP` and `+2 bullets`? |

---

## 3. Cross-Roster Anti-Clone Rule (Zero Reskinned Snipers / Blinkers)

**Strictly Forbidden**: Shipping a new Act mob that duplicates an earlier Act's movement + attack loop with only a color swap and slightly tweaked bullet speed (for example: two high-perch laser-sightline snipers, or two identical flank-blinkers).

Every new or reworked combat mob must differ from **every existing combat mob in the entire roster** on **at least 2 of these 3 mechanical axes**:
1. **Movement & Positioning Class** (`sine_weave` vs. `cruise` vs. `perch` vs. `chase_lunge` vs. `blink_flank` vs. `orbit`).
2. **Primary Attack Geometry / Hazard Mechanic** (`aimed_burst`, `spread_fan`, `sightline_snipe`, `burst_stream`, `wavy_ribbon`, `crossing_scythe`, `split_orb`, `radial_nova`, `melee_lunge`, `blink_ambush`, `web_slow`, `lava_fissure`, `rune_seal`, `void_well`, `claw_hook`, or a brand-new mechanic).
3. **Player Dodge Ask** (the primary movement/targeting response demanded of the pilot).

**Automated Enforcement**: Run `npm run mob-audit` (`scripts/mobAudit.ts`). Any new mob pairing with Jaccard feature similarity **`>= 0.80` (`HIGH OVERLAP`)** against an existing mob must be differentiated before shipping (test with `npm run mob-audit -- --strict-uniqueness`).

---

## 4. Target Difficulty Rating (`D`–`S`) & Telemetry Corroboration

Every mob and boss is assigned a **Target Difficulty (`D`–`S`)** relative to its origin Act in `ENEMY_ROSTER_AUDIT.md`, then continuously checked against live & simulated telemetry:

| Tier | Role Meaning (Relative to Origin Act) | Expected Telemetry Signal (Presence-Normalized) |
| :---: | :--- | :--- |
| **`D`** | Non-lethal / utility (e.g., *Treasure Cat*). | `0%` direct damage (optional DPS/scoop check). |
| **`C`** | Baseline fodder/skirmisher; low solo lethality, pressures in squads or crossfire. | `~10–24%` of stage incoming damage when present; low solo kill rate. |
| **`B`** | Active pressure unit or mid-tier disruptor; forces continuous dodging or lane shifts. | `~24–42%` of stage incoming damage when present (or lower direct dmg if tagged **Indirect/Zoning**). |
| **`A`** | High-priority killer, anchor heavy, stage miniboss check, or introductory Act boss. | `~42%+` of non-boss stage damage (or `34–52%` on boss stages) / high death-run attribution. |
| **`S`** | Apex threat — marquee mid/late Act bosses and pinnacle Endgame bosses. | `52%+` of boss-stage incoming damage and primary death-run driver on undergeared runs. |

### Telemetry Attribution Contract
- All enemy projectiles, splits, contact rams, lunges, fissures, rune seals, void wells, hooks, and beams are automatically attributed via canonical **`ownerKind.channel`** keys (e.g., `siamese_sniper.shot`, `spider_skitter.lunge`, `hell_gargoyle.hook`, `boss_ignis.fissure`) inside `combat.srcBreakdown` (both live Firestore telemetry and `scripts/playtest.ts`).
- `formatPlaytestMarkdownReport` rolls up `ownerKind.*` into a **Per-Enemy Threat Rollup** table with presence-normalized damage share and an **Observed Tier (`D`–`S`)**.
- **How to Read Mismatches**:
  - **Target `C` → Observed `A`**: Overtuned damage, unreadable telegraph, or un-staggered squad burst → tone down or improve telegraph.
  - **Target `A`/`S` → Observed `C`**: Toothless, outrunnable, or safe-spotted → tighten pattern coverage or projectile/lunge speed.
  - **Indirect/Zoning Caveat**: Mobs tagged *Indirect/Zoning* (e.g., `spider_weaver` slow webs, `void_maine_coon` gravity pulls) intentionally deal less direct damage while amplifying squad hits—evaluate them via stage hit/death correlation rather than direct damage share alone.

---

## 5. Act-Level Mechanical Gimmicks

Every Act must feel mechanically distinct, and **at least 2 of its 3 regular mobs** must actively express the Act's gimmick:

- **Act 1 — Twilight Airspace (Vintage Dogfighting Basics)**: Clean formation sweeps, readable spreads, and classic sightline sniping (`tabby_scout`, `calico_bomber`, `siamese_sniper`).
- **Act 2 — Cinder Caverns (Ambush & Mobility Control)**: Long-reach melee pounces, sticky cobweb slow zones, and cavern ambush geometry (`spider_skitter`, `spider_weaver`, `spider_fang`).
- **Act 3 — The Molten Core (Area Denial & Elemental Fire)**: Sweeping dragon-breath curtains, 360° caldera novas, splitting mortars, lava fissures, and sinusoidal flame-serpent ribbons (`magma_lynx`, `magma_tortie`, `magma_caracal`).
- **Act 4 — The Ashen Sanctum (Displacement & Execution Pressure)**: Shadow-rift ambushes, cathedral chain-hook yanks + crossing cleavers, and delayed occult blood-sigil rituals (`hell_imp`, `hell_gargoyle`, `hell_warlock`).
- **The Endless Dark (Celestial Void & Gravity Manipulation)**: Phase-slip flankers, gravity-well anchors, and eclipse duelist lances (`void_sphynx`, `void_maine_coon`, `void_tuxedo`).

---

## 6. Pre-Ship Regular Mob Implementation Checklist

Before shipping any new mob or mob rework in `src/game/enemies/`, `src/game/enemyRegistry.ts`, or `src/game/progression.ts`:
1. **Mob Identity Card Complete**: Role, Movement, Attack, Dodge Ask, Miniboss/T2 twist, and Target Difficulty (`D`–`S`) defined.
2. **Automated Mob Audit (`npm run mob-audit`)**:
   - Auto-discovers every non-boss in `ENEMY_ARCHETYPES` (`!handler.isBoss`).
   - Must exit `0` across stability (`no NaN`), threat coverage, and miniboss death cleanup.
   - Verify the new/reworked mob creates **zero new `HIGH OVERLAP` (`>= 80%`) pairs**.
3. **Telemetry & Scaling Parity**:
   - All attacks pull damage & accuracy from `getScaledEnemyAttack(...)` in `src/game/defenseCompiler.ts`.
   - Any custom hazard or out-of-band projectile spawned outside `handler.update()` explicitly sets `ownerKind: e.kind` so `srcBreakdown` telemetry attributes damage cleanly.
   - Verify `scripts/playtest.ts` models any new hazard mechanics accurately.
4. **Living Docs Updated**:
   - Add/update the unit's row in **`ENEMY_ROSTER_AUDIT.md`** (all 4 uniqueness/theme axes, mechanical tags, overlap risk, and Target `D`–`S` difficulty).
   - Add/update its visual craft grade in **`DESIGN_BIBLE.md §4.4`**.
5. **Balance & Playtest Gate**:
   - Run `npm run mob-audit`, `npm run balance`, and `npm run playtest` on the affected Act to confirm fair clear rates, hull tension, and expected Observed Difficulty alignment.
