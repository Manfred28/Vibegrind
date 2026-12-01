# Winghound Development Backlog

Tracked design, content, visual, and mechanical improvements deferred for future passes. Items here were explicitly scoped out of the current combat/economy pass so core balance, telemetry, and progression settle first.

---

## 1. Visuals & Art Polish

### Custom Module Icons
- **Goal**: Replace text-only module headers in the Hangar Chain Bench, Ordnance Cargo, and live HUD chain strip with bespoke aviation/brass iconography for every projectile, trigger, modifier, and multicast module.
- **Details**: Distinct silhouettes per category (e.g., gear/spark for Triggers, bullet/shell/gyro for Projectiles, calipers/lens/magnet for Modifiers, fan/split-barrel for Multicasts) that read crisply at both 20px (HUD) and 32px (Hangar card).

### Act 3 Enemy Visual & Pattern Overhaul ("More Cat, More Fire, Less Planes")
- **Goal**: Rework Act 3 (*The Molten Core*) enemy art and attack silhouettes so they feel unmistakably feline and volcanic rather than reskinned aircraft with recycled sniper shots.
- **Details**:
  - Push silhouette and portrait designs toward fiery fantasy felines (ember-maned lynx, lava-plated panther, draconic magma-cat) with less plane fuselage hardware.
  - Replace generic sniper/aimed-pellet patterns with creative elemental behaviors:
    - **Wavy Flame Barrage**: Sinusoidal serpentine fire streams that force rhythmic lateral weaving.
    - **Cat-Dragon Fire Wall**: A lounging/gliding magma drake-cat that sweeps across a lane and exhales a persistent wall of fire across the arena.
    - **Radial Nova Cat**: An aggressive pressure feline that dives in and pulses 360° circular AoE rings (echoing Lord Purr-dition's pressure circles on a smaller skirmisher scale).
  - Follow `/skills/winghound-enemy-design/SKILL.md` when authoring the updated Act 3 roster.

---

## 2. Campaign Progression & Loot Signposting

### Campaign Grinding & Targeted Farming Signposting
- **Goal**: Help players understand *when* and *where* to repeat earlier stages as campaign difficulty ramps, instead of blindly clicking "Next" until hitting a wall.
- **Details**:
  - Surface clear stage loot specialties on the Campaign Map and post-defeat screens (e.g., recommending a Module-heavy stage if the player's chain is under-slotted, or a Defense Cube stage if their Hull/Shield is behind the Act curve).
  - Highlight chase iLvl targets and highlight repeatable farm stages subtly when a player fails a Boss or Miniboss encounter.

---

## 3. Tabled Endgame Systems (Rework Required)

### Defensive Relics Rework
- **Current Status**: Tabled (`BOSS_RELIC_DROP_CHANCE = 0`, UI hidden in Defense Bay; save schema preserved).
- **Why Tabled**: Without Act scaling, flat defensive relics behave like endgame chase gear rather than Act 1–4 progression pieces, and 3 simultaneous slots make defensive power spiky and hard to balance.
- **Planned Rework**:
  - Limit airframes to **1 active Relic slot** (a build-defining keystone choice).
  - Scale relic effects cleanly with Act / Area Level or tie them to an endgame Act 5+ / Boss Rush progression tier.

### Legendary (`mythic`) Tier Rework
- **Current Status**: Tabled (zero drop weight in `progression.ts`; Ace-Grade is the current natural rarity ceiling; save schema preserved).
- **Why Tabled**: Currently `mythic` only multiplies numerical rolls, which dilutes what a Legendary drop should feel like.
- **Planned Rework**:
  - Every Legendary **modifier** should grant a bespoke, tailored mechanical twist specific to that module (not just higher numbers).
  - Every Legendary **weapon chassis** should carry a unique signature airframe/firing mechanic (e.g., heat-venting overdrive, split-barrels on overcharge, built-in trigger echo).

---

## 4. Ordnance Chain Mechanics to Explore

### Alternating 2-Projectile Combo Bonus (Slotting Attacks Side-by-Side)
- **Context**: Currently, slotting two Attack Projectile modules consecutively without a Trigger alternates firing them in separate cast blocks (`Cast Block #1 → Cast Block #2`), which is rarely superior to stacking modifiers onto a single primary projectile.
- **Concept to Consider**: Reward deliberate dual-projectile chains when two *different* projectiles sit adjacent without a Trigger — e.g., an **Alternating Volley / Crossfire Combo** bonus (faster cycle handoff, combo crit/damage boost on alternating hits, or priming synergy where Projectile A marks targets for Projectile B).
- **Alternative Considered**: Giving projectile cards a secondary "Reserve / Companion" stat when slotted alongside another primary attack.
