---
name: winghound-module-design
description: End-to-end design, implementation, and 4-layer 60Hz balance testing protocol for introducing or reworking Winghound ordnance modules (projectiles, multicasts, modifiers, triggers). Use whenever adding a new module, reworking an existing gimmick, or auditing experimental ordnance against standard peers.
skill_version: 1.0.0
last_revised_game_version: 1.16.0
last_revised_date: 2026-12-11
---

# Winghound New Module Design & Balance Testing Skill

> **Skill Version**: `1.0.0`  
> **Game Balance Version**: `1.16.0` (`2026-12-11`)  
> **Companion Skill**: `skills/winghound-balance-testing/SKILL.md`  
> **Mechanical Decision Log**: `docs/decisions/README.md`

Use this skill whenever you introduce a new ordnance module (projectile, multicast, modifier, or trigger) or rework an existing module's mechanics. Bare 1-socket parity tests (`playtest:parity`) alone **cannot** catch multi-slot trigger amplification, pierce-on-hit explosions, or modifier power creep—every new module must clear all four verification layers below before shipping.

---

## 1. Pre-Implementation Design Gate

Before writing code, verify the module passes all four design checks:

1. **Distinct Mechanical Gimmick (No Stat-Stick Clones)**:
   - Every projectile must introduce a concrete spatial, status, or interaction hook (e.g., Twin-Target Tether, sky-drop artillery, wall-banked hitscan, bullet-clearing wave, orbiting fling)—not just "wider projectile with pierce."
   - Every modifier must create a build-craft decision (positional rule, conditional synergy, or meaningful trade-off) rather than strictly beating `Heavy Brass` (`HVY`), `Rapid Breech` (`RPD`), or `Deadeye Lens` (`CRT`) in a single slot.
2. **Genre & Dodge-Loop Fit**:
   - Winghound is a bullet-hell shmup built on constant motion, grazing, and deliberate Focus weaving. **Never** add mechanics that reward standing still or passive tanking (e.g., removed `Anchor Brace`).
3. **Clear Role Lane (Never Dual-Role Dominant)**:
   - Pick a primary lane: **Single-Target Boss**, **Swarm/Pack Cleave**, **Trigger Carrier**, **Armor/Status Enabler**, or **Defensive Utility**.
   - A module with strong utility (e.g., bullet-clearing on `Propwash Chaff`, blocker-bypass on `Dive-Siren`) must pay for it in raw damage or radius.
4. **Act Pacing & Unlock Tier**:
   - Assign an explicit Act unlock tier (`1`–`5`) in `src/game/campaign.ts` (`EXPERIMENTAL_UNLOCK_TIERS` or standard unlock tables) based on synergy prerequisites—self-contained geometry early, complex trigger/status cascades in Acts 3–5.

---

## 2. Codebase Wiring Checklist

When adding or reworking a module, keep all touchpoints in sync:

- **Definitions & Scaling**: `src/game/types.ts` (archetype/fields), `src/game/catalog.ts` (`MODULE_BLUEPRINTS`, `createModuleItem` scaling, loot/Bazaar pool), `src/game/campaign.ts` (unlock tier).
- **Compilation & Static Model**: `src/game/chainCompiler.ts` (modifier accumulation, cast-node fields, tags), `src/game/balanceAnalyzer.ts` (Boss & Swarm DPS modeling calibrated to 60Hz reality).
- **60Hz Runtime & Rendering**: `src/game/world/*` (re-exported by `engineState.ts`; fixed-size preallocated pools—never allocate per-frame!), `src/game/ordnance/*` (re-exported by `ordnanceCombat.ts`; physics, hit/tether/status hooks, zero recursion on shared damage), `src/game/rendering/projectilesRenderer.ts` / `effectsRenderer.ts` (60–30–10 clarity: player VFX stay *beneath* enemy bullets).
- **UI & Formatting**: `src/components/hangar/ModuleIcon.tsx` or `ProjectileIcon.tsx`, `src/components/hangar/moduleFormatting.ts`, `src/components/SettingsModal.tsx` (pool counts if experimental).
- **Tests**: `scripts/balance.ts` (invariant assertions & tier counts) and `scripts/comboAudit.ts` (Suite C head-to-head rows).

---

## 3. Mandatory 4-Layer Balance Testing Protocol

**Never sign off on a module until all 4 layers pass.**

### Layer 1: Typecheck & Static Invariants (`npm run lint && npm run balance`)
- Zero TypeScript errors.
- 100% of `scripts/balance.ts` assertions PASS:
  - Strict `iLvl` & rarity monotonicity (`iLvl(L+1, R) > iLvl(L, R)`).
  - Saturation & hard-cap safety (multicast damage ceilings `< 1.0×`, 4th-mod saturation, no runaway scaling at iLvl 90–140).
  - Updated unlock tier counts if adding/removing modules.

### Layer 2: Bare 60Hz Projectile Parity (`npm run playtest:parity`)
- Required for every new or modified projectile:
  - **0 Parity Alerts** (`|Boss Drift| <= 35%`, `|Swarm Drift| <= 35%`).
  - **No Dual-Role Outlier**: never `> 1.35×` median in *both* Boss and Swarm simultaneously.
  - **No Dead Weight**: never `< 0.55×` median in *both* Boss and Swarm simultaneously.

### Layer 3: Multi-Slot 60Hz Head-to-Head Combat Audit (`npm run combo-audit`)
**This is the mandatory gate that catches multi-slot power creep.** Add the new module to **Suite C** in `scripts/comboAudit.ts` (Lv 55 Ace, 60Hz Boss & Swarm) and verify against identical-slot standard peers:

| Module Kind | Required Suite C Test Harness | Target 60Hz Live Power Envelope (vs Std Median) | Red-Flag Trigger |
| :--- | :--- | :--- | :--- |
| **Projectile (Payload)** | `3× + HVY + RVT → HIT→ + 3× + [NEW]` | **Boss**: `0.75×–1.15×` · **Swarm**: `0.85×–1.60×` | `> 1.15×` Boss **AND** `> 1.60×` Swarm, or Swarm drift `> +45%` |
| **Projectile (D0 Carrier)** | `3× + WTP + [NEW] + HVY → HIT→ + 3× + SRN` | **Boss**: `<= 1.25×` · **Swarm**: `<= 1.50×` | Wide hitbox + high `basePierce` multiplying `HIT→` procs (`> 1.6×` std Swarm) |
| **Multicast** | `[NEW] + HVY + RVT → HIT→ + 3× + SRN` | **Boss**: `0.85×–1.15×` · **Swarm**: `0.65×–1.15×` vs `2×`/`3×` | Strictly beats both `2×` and `3×` on both Boss and Swarm |
| **Modifier** | `3× + [NEW] + [Payload]` (placed after payload if backward-linking) | **Boss & Swarm**: `0.85×–1.18×` vs `HVY`/`RPD`/`CRT`/`CHK` | Strictly `> 1.20×` on both axes with no drawback, or AoE chain drift `> +50%` |
| **Signature Build** | Add 1 realistic 7–8 slot endgame build using the module | Zero NaN, zero bullet-cap saturation, `|Boss Drift| <= 35%` | Live Swarm `> 2.5×` Static Swarm |

### Layer 4: Human Playtest & Telemetry Corroboration
When evaluating real human playtest logs (`winghound-vX.Y.Z-playtest-*.md`):
- **Watch for Stage-Average Dilution**: Short-range or pack-erasing builds (like `CHF` + `HIT→`) can show low stage-average `Live/Static SW` ratios simply because waves die instantly and combat downtime dilutes the average. Always cross-check against Suite C's sustained 60Hz Swarm DPS!
- **Check Drop Exposure**: Verify the new module actually appears in Act-appropriate combat drops (not only Bazaar) across a 30–40 stage run.
- **Check Feel vs. Numbers**: If a module feels great mechanically (e.g., `Dive-Siren Shell`) but tests hot, trim numbers (`baseDamage`, `explosionRadius`, `basePierce`) rather than gutting its core identity.

---

## 4. Known Balance Traps (Learn From Past Bugs)

1. **Wide Hitbox + High Pierce + `HIT→` Explosion** (*Propwash Chaff v1*):
   - A `24px` wide wave with `basePierce: 4` looked modest at bare iLvl 1 (`0.75×` Boss / `1.05×` Swarm) but hit **124k Swarm DPS (`+339%` over static)** when carrying `3× + WTP + HIT→` because each pierce triggered a full child volley.
   - **Rule**: Wide-sweep projectiles should cap `basePierce <= 2` (or `<= 1` if they also have a multi-target gimmick like Bolas Tether).
2. **Unbounded Multi-Target AoE Modifiers** (*Static Coil v1*):
   - Flat high-ratio chain jumps (`0.40×`) on AoE payloads compound multiplicatively in packs (`1.59×` std Swarm). Keep secondary chain ratios conservative (`0.25–0.30×`) and verify on blast payloads.
3. **Triple-Stat Budget Creep** (*Retro-Link Coupler v1*):
   - Combining `+26% Dmg`, `+14% Fire Rate`, and `+10% Crit` in one slot beat every standard single-stat mod by `+28–30%`. Multi-stat modifiers must budget their combined product around `~1.08–1.15×` standard single-stat peers.
4. **Infinite-Loop Damage Sharing** (*Bolas Tether*):
   - Any damage-sharing or echo mechanic must emit `category: 'secondary'` and **never** re-trigger itself on secondary damage, and must use a fixed-size pool (e.g., `MAX_BOLA_TETHERS = 12`) with pair deduplication.
