---
name: winghound-enemy-design
description: Design constitution and implementation checklist for authoring Winghound enemies, minibosses, bosses, and Act-level combat identities. Use whenever adding, reworking, or reviewing enemy visuals, attack patterns, or Act gimmicks.
---

# Winghound Enemy & Encounter Design Skill

Use this skill whenever designing, reworking, or auditing enemies, minibosses, bosses, or Act rosters in *Winghound*. Every hostile unit in the sky must reinforce the game's core identity (**high-contrast feline aerial villains vs. Barnaby the Winghound**) while presenting a crisp, readable tactical problem.

---

## 1. Unmistakable Cat Theme (Visual Identity First)

Every enemy must read as a **cat** at a glance—both in Hangar/bestiary portraits and at combat scale in motion on the 60fps canvas.

- **Silhouette & Anatomy**: Prominent feline ears, whiskers/muzzle, expressive slit eyes, curled or lashing tails, paw-claws, and feline posture. Avoid generic sci-fi drones or plain warplanes with tiny cat stickers slapped on.
- **Breed & Fantasy Variety**: Vary silhouettes across real breeds (Tabby, Siamese, Calico, Persian, Caracal, Lynx, Tortie) *and* full fantasy cats (arachnid-felines, magma-drake cats, obsidian gargoyle-cats, demonic warlock-cats).
- **Less Plane, More Feline**: Early Acts (Act 1 *Twilight Airspace*) can blend vintage aviation goggles/biplanes with unmistakable cat pilots, while deeper Acts (Caverns, Molten Core, Ashen Sanctum) should lean increasingly into **elemental / fantasy feline anatomy** rather than repeating airplane silhouettes.
- **Visual Contrast**: Enemy hulls and telegraphs must pop cleanly against their biome backdrop. Never let an enemy or projectile blend into floor lava, cavern stone, or twilight clouds.

---

## 2. Explicit Danger Level & "Plan to Kill the Player"

Before writing a single line of AI code in `src/game/enemyRegistry.ts`, define the unit's **Danger Tier** and its concrete **Plan to Kill Barnaby**:

| Danger Tier | Role in Wave | Plan to Kill the Player | Survivability / Threat Feel |
| :--- | :--- | :--- | :--- |
| **Fodder / Skirmisher** | Appears in squads (3–6+) | Weak alone, dangerous in a crowd—clips dodging lanes, creates crossfire angles, or forces movement into heavier threats. | Low HP; dies fast to a decent build, punishes ignoring the swarm. |
| **Specialist / Disruptor** | Appears in pairs or mixed packs | Denies safe zones (walls of fire, web slows, gravity/rune hazards, flanking dashes) to break up passive kiting. | Moderate HP; high priority target. |
| **Heavy / Elite** | Anchor of mid/late waves | Commands screen space with chunky, telegraphed signature attacks that deal real Hull/Shield damage if respected poorly. | High HP; must visibly feel dangerous when it enters the screen. |
| **Miniboss (Stages X-1, X-2, X-3)** | Stage finale skill check | Executes a named signature threat (long-reach ambush lunge, claw-chain hook yank, radial pressure burst) with a fast enough tempo to challenge Barnaby's flight speed. | Dedicated boss bar; clear punish windows + lethal signature move. |
| **Act Boss (Stage X-4)** | Multi-phase Act climax | Escalates across 3 phases (100% → 65% → 30% HP), combining movement control, bullet patterns, and high-impact telegraphed AoE slams (e.g., *Crimson Smash*). | Major encounter (~25–30s TTK for a B-tier build); unmistakable phase shifts. |

**Rule of Thumb**: If you cannot explain *how this enemy actually threatens to kill a moving player* in one sentence, redesign its pattern before shipping it.

---

## 3. Attack Pattern Variety (Beyond Generic Aimed Bullets)

Generic aimed pellets are acceptable only for baseline Act 1 fodder or light filler between signature moves. New and reworked enemies must pull from a rich vocabulary of **thematic, readable attack patterns**:

- **Wavy / Serpentine Streams**: Sinusoidal ribbons of fire or energy that require rhythmic weaving rather than straight-line strafing.
- **Sweeping Barriers / Fire Walls**: A predator lunges or glides across a lane leaving a lingering wall of embers, webs, or cursed flame that slices the arena in half.
- **Radial Circle AoE & Nova Rings**: Close-to-mid range brawlers that pulse 360° circular shockwaves or expanding ember rings (forcing spacing awareness).
- **Telegraphed Ambush Dashes**: Sightline telegraph → high-speed, long-reach pounce that can genuinely threaten Barnaby's position and optionally drops trail hazards behind it.
- **Displace / Hook Mechanics**: Telegraphed claw-chain or silk tether (e.g., *The Scratcher*'s Claw-Chain Hook) that pulls Barnaby out of safe positioning into a telegraphed close-range punish if not dodged.
- **Telegraphed Ground / Sky Slams**: Large, unmistakable high-damage AoE impact zones (e.g., *Lord Purr-dition*'s Crimson Smash) with clear visual wind-up, converging impact indicator, and heavy detonation payoff.

**Telegraph Discipline**:
- Every lethal, high-damage, dash, hook, or AoE attack **must** have a crisp pre-fire telegraph (0.55s–1.5s depending on blast radius) so skilled dodging is always rewarded.
- Match the attack's visual silhouette and audio cue directly to the enemy's theme (silk snares for spider-cats, magma waves/fire walls for molten cats, iron chains and crimson sigils for sanctum demons).

---

## 4. Act-Level Mechanical Gimmicks

Each Act should feel mechanically distinct—not just a color-swapped backdrop with higher HP multipliers:

- **Act 1 — Twilight Airspace (Ace Squadron Basics)**: Classic aerial dogfighting—clean formation sweeps, crisp aimed volleys, and Baron Von Whiskers' vintage ace maneuvers. Teaches movement, focus dodging, and loot scooping.
- **Act 2 — Cinder Caverns (Ambush & Mobility Control)**: Arachnid-felines emphasizing **long-reach pounce dashes**, sticky silk/web zoning, and trail bullets that punish static corner camping.
- **Act 3 — The Molten Core (Area Denial & Elemental Fire)**: *Target direction*: Fire-breathing draconic/volcanic felines emphasizing **wavy flame barrages, sweeping fire walls, and radial AoE pulses** that heat-box the arena.
- **Act 4 — The Ashen Sanctum (Displacement & Execution Pressure)**: Demonic felines combining **high-tempo pursuers** (Rakan-hiss), **claw-chain hook pulls** (The Scratcher), cursed rune zones, and **Lord Purr-dition's heavy Crimson Smash AoE slams**.

When creating any future Act (Act 5+), define its **one-line mechanical gimmick** first and ensure at least 2 of its 3 regular enemies plus its Boss actively express that gimmick.

---

## 5. Pre-Ship Enemy Implementation Checklist

When implementing or modifying an enemy in `src/game/enemyRegistry.ts`, `src/game/engine.ts`, and `src/game/renderer.ts`:
1. **Theme Check**: Is the feline silhouette, name, and attack fantasy unmistakably cat-themed?
2. **Speed vs. Barnaby Check**: Can its dash, chase, or projectile speed actually pressure Barnaby's baseline flight speed (`290 px/s`)? (Avoid short dashes or sluggish chases that can be effortlessly outrun.)
3. **Telegraph & Fairness Check**: Do high-damage moves give clear visual wind-up without unavoidable screen-wide hits?
4. **Damage Scaling Check**: Do all enemy attacks pull scaled damage & accuracy from `getScaledEnemyAttack(...)` in `src/game/progression.ts` so Armor, Evasion, and Area Level curves stay coherent?
5. **Headless Playtest Check**: Run `npm run balance` and `npm run playtest` to confirm no NaNs, stuck waves, unfair instant-kills, or runaway TTK regressions.
