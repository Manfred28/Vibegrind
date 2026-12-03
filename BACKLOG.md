# Winghound Development Backlog

> **Active Multi-Session Plan**: See `ROADMAP.md` for the current prioritized milestone sequence (Telemetry → Fat Cat Shop/Salvage → Boss Runner & Rework → Animations/Assets → Pre-Endgame Snapshot & Bounties).

Tracked design, content, visual, and mechanical improvements deferred for future passes. Items here were explicitly scoped out of the current combat/economy pass so core balance, telemetry, and progression settle first.

---

## 1. Visuals & Art Polish

### Enemy Animations
- **Goal**: Bring enemy feline sprites to life with multi-frame or layered procedural animations rather than static rotated cutouts.
- **Details**:
  - Idle movement cycles (wingbeats on drake/imp/scout felines, leg skittering on spider-cats, flickering mane/tail flame cycles on Molten Core beasts).
  - Readable attack windup, charge-glow, lunge-stretch, and firing recoil choreography tied directly to each archetype's telegraph and burst phases.
  - Distinct death/shatter transitions per biome (feather/smoke burst, web dissolution, volcanic ash burst, brimstone banish).

### Custom Module, Weapon, Sky Event & Defense Cube Assets *(Shipped — 2026-12-02)*
- **Status**: Shipped bespoke 1930s gouache & ink painted assets for all 4 Defense Power Cubes (`PowerCubeIcon`), plus bespoke SVG iconography for all 10 Modifiers, 3 Multicasts, 6 Triggers (`ModuleIcon`), 9 Weapon Chassis (`WeaponIcon`), 5 Sky Events (`SkyEventIcon`), and 11 Relics (`RelicIcon`) across the Hangar, Defense Bay, HUD chain strip, Campaign Launch Bar, and EndModal.
- **Ongoing Tracking**: Future art upgrades (e.g., painted in-world loot crates, painted weapon plates, bespoke `ItemTypeIcon` micro-emblems, and enemy animation frames) are tracked candidly in `DESIGN_BIBLE.md` §4.4 (*Living Asset Quality Register*).

---

## 2. Campaign Progression & Loot Signposting

### Campaign Grinding & Targeted Farming Signposting *(Shipped — 2026-12-03)*
- **Status**: Shipped `src/game/farmingAdvisor.ts` with plain-language targeted farming signposting on both the post-defeat `EndModal` (with 1-click farm launch) and `CampaignMap` (when returning after a defeat or inspecting an uncleared Boss behind the Act curve).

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

---

## 5. Inventory & Hangar QoL

### Item Locking (Salvage Protection)
- **Goal**: Let players toggle a lock on favorite unequipped Weapons, Ordnance Modules, and Power Cubes in the Hangar, Defense Bay, and Bazaar Quick Salvage drawer so prized swap pieces cannot be accidentally salvaged into Brass Scrip.
- **Details**:
  - Persist a lightweight `locked?: boolean` flag on item records in `CampaignSaveState`.
  - Render a compact brass padlock toggle on unequipped cargo/chassis cards and suppress/disable the Salvage action while locked (including hiding or graying out locked items in Bazaar Quick Salvage).

