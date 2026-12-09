# MDR-0002: Experimental Ordnance Parity & Maw Specialized Chassis Balance

- **Date**: 2026-12-09
- **Game / Balance Version**: `1.15.0`
- **Status**: Accepted
- **Affected Files**: `src/game/catalog.ts`, `src/game/chainCompiler.ts`, `src/game/balanceAnalyzer.ts`, `scripts/balance.ts`

## Context & Observed Data

A 60Hz live combat parity & stress audit (`human_avg`, ±4.5° aim jitter) across all 14 Experimental Ordnance modules and all 4 Maw-Unlocked Specialized Weapon Chassis surfaced four balance and modeling issues:

1. **`Clockwork Escort` (`ORB`) Point-Blank Grinding**: While normal-range flung DPS (`playtest:parity`) matched static parity, hugging a boss at point-blank orbit range (`orbitHitCooldown: 0.32s`) stacked rapid orbit contact ticks on top of flung shots (`+84%` ST / `+99%` SW at point-blank range).
2. **`Carbon-Arc Searchlight` (`RAY`) Choked-Beam Swarm Over-Scoring & `Brittle Primer` (`BRT`) AoE Shatter**: Bare `RAY` matched `playtest:parity` (`122` SW), but choked multicast beams (`count > 1 && spreadDeg < 10`) stacked onto the same line and drifted `-60%` to `-92%` in Swarm; meanwhile `BRT` + AoE blasts (`Dive-Siren`) shattered multiple fatigued targets simultaneously (`+59%` Swarm under-scored).
3. **Maw Specialized Chassis vs. Standard 9-Slot (`8+1` Socket-Punched) Endless Weapons**:
   - Design goal: Every Maw-unlocked specialized frame should feel **noticeably stronger (`~1.14×–1.40×`)** than a standard 9-slot Endless weapon in its specialty lane without breaking the game.
   - `Ace's Pocket Howitzer` (`compact_powerhouse`, 5s) had `damageMult: 3.15 × cadenceMult: 1.32` (`4.16×` raw), hitting `46k–57k` live ST (~2× standard 8s–9s rigs) and beating 9–10 slot frames in both ST and Swarm.
   - `Siege-Mortar Broadhead` (`blast_broadhead`, 9s) combined `+35%` radius (`+82%` area), `+25%` zone duration, and `0.30s` zone trigger ICD, producing runaway Swarm dominance (`+80%` over static) while lagging in single-target feel.
   - `Dreadnought Ten-Bore` (`heavy_ten_bore`, 10s) was over-penalized (`0.76 × 0.78 = 0.59×` raw), losing to standard 8s/9s Rotary in live 60Hz chains.
   - `Furnace-Core Igniter` (`thermal_igniter`, 9s) sat slightly behind standard 9s Rotary (`0.95×` beam-search peak).

## Decision

1. **Clockwork Escort (`ORB`) Point-Blank Guardrail**:
   - `catalog.ts`: raised `orbitHitCooldown` from `0.32s → 0.48s` while preserving normal-range `baseDamage: 22`, `basePierce: 2`, and `1.35×` fling so `playtest:parity` stays at `0/17` alerts while point-blank orbit-grinding is curbed.
2. **Searchlight (`RAY`) Choked Overlap & Brittle (`BRT`) AoE Swarm Calibration**:
   - `balanceAnalyzer.ts`: added `0.45×` choked-beam overlap dampening when `count > 1 && spreadDeg < 10` (preserving bare `beam` Swarm parity), and added `1.55×` AoE blast shatter scaling to `brittleSwarmBonus`.
3. **Maw Specialized Chassis Rebalance (All 4 Noticeably Above Standard 9-Slot)**:
   - `compact_powerhouse` (5s): `damageMult` `3.15 → 2.65`, `cadenceMult` `1.32 → 1.28`.
   - `thermal_igniter` (9s): `damageMult` `1.18 → 1.38`, `cadenceMult` `1.09 → 1.18`.
   - `blast_broadhead` (9s): `damageMult` `1.08 → 1.20`, `cadenceMult` `1.04 → 1.09`, radius bonus `+35% → +18%` (caps `132/128 → 124/120`), zone duration `+25% → +15%`, zone trigger ICD `0.30s → 0.38s`.
   - `heavy_ten_bore` (10s): `damageMult` `0.76 → 0.86`, `cadenceMult` `0.78 → 0.88`, trigger drag reduction `-20% → -25%`.
   - `scripts/balance.ts`: updated Maw Specialized Chassis beam-search gate to require `>= 1.10×` and `<= 1.45×` over Standard 9-Slot for 9–10 slot frames (and `0.72×–1.45×` for 5-slot `Pocket Howitzer` vs. 9-slot D2 cascades).

## Reasoning & Trade-offs

- **Maw Reward Clarity**: Maw blueprints are late endgame unlocks; keeping them at `0.85×–1.05×` parity made them feel like sidegrades. Moving 9–10 slot Maw frames to `1.14×–1.40×` (and 5-slot `Pocket Howitzer` to `+20%` over Std 9s in 60Hz live combat) makes every unlock feel genuinely rewarding without re-introducing 2×–2.5× power cliffs.
- **Broadhead Swarm Restraint**: Because most stage time is spent clearing waves, cutting Broadhead's area/ICD runaway while raising its baseline `damageMult`/`cadenceMult` keeps it a crisp `+21%` Swarm upgrade over Std 9s (`54.9k` vs `45.4k`) instead of a screen-erasing outlier.

## Rejected Alternatives

- **Cutting `Clockwork Escort` base damage (`22 → 15`) and fling (`1.35× → 1.15×`)**: Verified in `playtest:parity` that this dropped normal-range `orbital` to `-45%` ST / `-47%` SW; raising `orbitHitCooldown` (`0.32s → 0.48s`) instead targets only point-blank grinding without hurting standard play.
- **Forcing `Pocket Howitzer` (5s) to beat 9-slot D2 beam-search peaks (`>= 1.10×`)**: Doing so requires `damageMult > 3.5×`, making a 5-slot direct barrel 2.5×–3× stronger than every other chassis in real 60Hz play.

## Verification & Revisit Triggers

- **`npm run playtest:parity`**: `0 / 17` projectile drift alerts, `4 / 4` endgame combo regressions PASS.
- **`npm run balance`**: 100% invariants PASS (`Thermal9 = 1.14×`, `Blast9 = 1.34× ST`, `TenBore10 = 1.40×`, `Pocket5 = 0.74×` vs 9s D2 beam-search peak; `+20%` live ST vs Std 9s in 60Hz).
- **Revisit Trigger**: When Experimental Ordnance graduates out of the Dev Settings flag into the main drop pool, add experimental multi-slot stress combos into `scripts/comboAudit.ts`.
