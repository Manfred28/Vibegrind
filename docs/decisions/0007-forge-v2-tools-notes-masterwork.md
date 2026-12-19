# 0007 — Forge v2: aimed tools, Swap Table, Forge Notes & Masterwork

## Metadata
- **Date**: `2026-12-19`
- **Game/Balance Version**: `1.17.0`
- **Status**: `Accepted`
- **Affected Files**: `src/game/craftOrbs.ts`, `src/game/catalog.ts`, `src/game/defenseCatalog.ts`, `src/game/craftCap.ts`, `src/game/swapTable.ts`, `src/game/forgeNotes.ts`, `src/game/masterwork.ts`, `src/game/types.ts`, `src/game/warrantBoard.ts`, `src/game/factionToolPools.ts`, `src/game/telemetry.ts`, `src/game/glossary.ts`, `src/game/persistence/saveMigration.ts`, `src/hooks/useForgeActions.ts`, `src/hooks/useSortieLoadout.ts`, `src/components/hangar/ForgeWorkbench.tsx`, `src/components/hangar/forge/*`, `src/components/SwapTableModal.tsx`, `src/components/BazaarModal.tsx`, `src/components/WarrantBoardModal.tsx`, `src/components/SettingsModal.tsx`, `scripts/balance.ts`

## Context & Observed Data
- Workshop Phase 3 (`BOUNTY_FORGE_WORKSHOP.md` §6, §7, §9). The Forge was a slot machine: Temper Forge and Rivet-Seal rebuilt the module through `createModuleItem(..., true, ...)`, silently rerolling every affix; Flux Caliper was a blind reroll; duplicates had no Forge use; crafting stopped at iLvl 96.
- Affixes were applied straight onto module stat fields during the roll and Power Cubes kept only an `affixLabel` string, so "keep this affix" was not expressible.
- The §6.5 balance gate (no S+ archetype more than 6% over its current ceiling from one Masterwork) failed at the spec values: weapon Damage ×1.12 → **+12.9%**, Cadence ×1.10 → **+10.4%**, a sealed ×1.5 projectile +Dmg affix → **+10.0%** (projectile damage affixes multiply `baseDamage`, so nothing dilutes them).

## Decision
- **Affix engine**: module affixes are table-driven (`getModuleAffixRange`, `rollModuleAffixValue`, `applyModuleBonusStat`, `rescaleModuleAffixValue`, `getModuleAffixPool` in `catalog.ts`; RNG call order unchanged for drops). Cubes gain structured `bonusAffixes` (`CubeBonusAffix`), written on every new cube; older cubes parse their deterministic `affixLabel` on demand (`getCubeBonusAffixes`). No save bump.
- **Temper Flux** keeps every affix (rescaled to the new rarity/iLvl at the same relative roll position) and rolls only the new slots: modules Brass 1, Ace 2 (3 at 38%), Warden 3; cubes use the drop count roll (Ace 2–3, Warden 3–4). Sky Warden: +3 iLvl, +5 with Treasury Bullion Grade (`getTemperWardenIlvlStep`). **Rivet-Seal** gets the same keep-affixes fix (deviation from "unchanged": it had the identical hidden reroll).
- **Calibrator**: 3 distinct candidate sets beside the current one; pick one or keep current; the tool is spent on the roll. Hold (one current affix in all candidates) costs 2; the Masterwork affix is always held for free; single-affix items can't Hold. The roll persists in `forgeProgress.pendingCalibration` (optional, sanitized) so a reload can't reroll for free; the bench blocks a second Calibrator until it is resolved.
- **Graft Torch** (*Graftwork*): donor from Cargo of the same `ModuleKind` / cube pillar, not Salvage Locked, not mythic; copies one chosen affix over one chosen target affix at the 75th percentile of the target's range (cubes: the deterministic nominal value); no duplicate stats; the stat must be rollable on the target; Masterwork affixes can't be copied or overwritten.
- **Infusion Core** (*Infusion*): same-category donor (weapon/module/cube) with a higher iLvl; target rises to `min(cap, donor iLvl)`; rarity, slots, Socket Punch, chassis cap, affixes (rescaled) and Masterwork stay. Riveted modules on an infused weapon ride along by the same iLvl delta (affixes kept). Equipped weapons can't be donors.
- **Rivet Reclaim** (*Rivet Reclaim*): Rivet-Breaker returns the freed module to Cargo intact (rivet tag dropped).
- **Swap Table** (Bazaar once 3+ tools are owned; Warrant Board Baron counter at R3): any 3 → 1 random (§6.2 weights without Socket Punch / Infusion Core); chosen trades need *Swap Ledger* (4:1 common, 8:1 Punch/Infusion), Preferred Client (Baron R5) improves them to 3:1 / 6:1. Preferred Client does **not** unlock chosen trades on its own (the Ledger is the gate). Two-step confirm lists exactly what is consumed.
- **Forge Notes**: drawer appears after the first note; 5 torn pages in Buster's voice; missing pages name their Case File; one locked Masterwork line until *The Seal*. Locked tools still drop and show "Technique unknown"; they can be traded at the Swap Table.
- **Masterwork** (*The Seal*): Sky Warden, non-mythic, max one per item; cost 1 Infusion Core + 1 Socket Punch + `300 × getCurrencyLevelScale(iLvl)` Scrip (143k at iLvl 90 ≈ 4.6 Sky Warden module salvages). Module/cube: one chosen affix × **`MASTERWORK_AFFIX_MULT = 1.3`** (baked into the value, so `chainCompiler`/`defenseCompiler` need no change; +1 Pierce can't be sealed). Weapon: one chosen base stat, **Damage ×1.05**, **Cadence ×1.05** (`cooldownMult = 1 / cadenceMult`), **Overcharge +0.15**; slots never change. Fields: `masterworkAffix` (module `ModuleBonusStatKey`, cube `CubeBonusStatKey`), `masterwork: true` + `masterworkStat` on weapons; sanitizers drop mismatched values. Gold seal glyph (✪) + "Masterwork" in labels and tooltips.
- **Dynamic cap**: `getCraftItemLevelCap(inputs)` (`craftCap.ts`) = `max(96, highest loot iLvl reached)` capped at 140, from the highest unlocked Dark stage (≤ 90), the deepest cleared Maw depth (`getMawAreaLevel`) and the top Apex Solarius drop of the highest defeated Crown; optional `extraLootIlvlReached` for Phase 4.
- **Drop pool**: `rollRandomCraftOrb` and legacy contracts now use the §6.2 base weights (seedable); per-tool `dropWeight` removed.
- **UI**: "Craft Orb(s)" → "Forge Tool(s)" in player copy (internal ids unchanged); `ForgeWorkbench` split into `OrbPicker` / `TargetPicker` / `ForgePreview` plus tool panels, Notes drawer and the Winghound Seal bench.
- **Telemetry**: `trackForgeEvent` (`forge_craft`, `forge_swap`, `forge_note_recovered`, `masterwork_applied`), gated by `telemetryEnabled`.

## Reasoning & Trade-offs
- Baking Masterwork into the stored value keeps every compiler, tooltip and save path unchanged and lets Infusion/Temper rescale it like any affix.
- The gate is measured on the Endless Dark brackets (5-slot iLvl 45, 8-slot iLvl 65) because Masterwork needs Bounty-only tools; the Act 1 starter sweep is excluded. Weapon options were scaled to ×1.05 (largest clean value under 6%); the affix multiplier to ×1.3 because a sealed projectile +Dmg affix multiplies `baseDamage` directly. Overcharge +0.15 shows +0% in the static evaluator (it only matters under overcharge compression), so it stays at the spec value as the situational pick.
- A persisted pending Calibrator choice costs one optional save field but removes the reload exploit and survives navigation.

## Rejected Alternatives
- Deterministic Calibrator seeds per item instead of a persisted choice: "keep current" would re-show identical candidates next time and Hold toggles would expose four sets for free.
- Keeping ×1.12 / ×1.10 / ×1.5: fails the §6.5 gate by 4–7 points.
- Letting Baron R5 unlock chosen trades without the Ledger: undercuts the Baron Case File reward.

## Verification & Revisit Triggers
- **Before / After Metrics**: `npm run balance` 56/56 invariants before and after; new §14E Masterwork gate worst **+5.9%** (Damage +5.3%, Cadence +5.1%, Overcharge +0.0%, sealed affix +5.9% kitted / +5.9% lone). `npm run trigger-audit` 17/17. 34 new unit tests (`forgeV2.test.ts`).
- **Revisit Triggers**: telemetry showing Masterwork weapons are never chosen (raise Damage/Cadence toward the gate) or one option dominates; tool/Swap volumes from `forge_swap` / `forge_craft` (re-tune §6.2 weights, Swap ratios and `V2_COMBAT_TOOL_DROP_MULT`); Phase 4 endgame Bounties (feed their strongbox iLvl into `extraLootIlvlReached`).
