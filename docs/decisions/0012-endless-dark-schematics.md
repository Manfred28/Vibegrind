# 0012 — Endless Dark Schematics, Campaign Pool Re-pacing & Cable-Cutter Bolas Cut

## Metadata
- **Date**: `2026-12-20`
- **Game/Balance Version**: `1.17.0` (save `CAMPAIGN_SAVE_VERSION` 5 → 6)
- **Status**: `Accepted`
- **Affected Files**: `src/game/schematics.ts` (new), `src/game/campaign.ts`, `src/game/catalog.ts`, `src/game/bazaar.ts`, `src/game/bountyRewards.ts`, `src/game/bounties.ts`, `src/game/warrantBoard.ts`, `src/game/engine.ts`, `src/game/types.ts`, `src/game/persistence/saveMigration.ts`, `src/game/persistence/storageKeys.ts`, `src/hooks/useSortieLoadout.ts`, `src/hooks/useWinghoundEngine.ts`, `src/components/hangar/DraftingTable.tsx` (new), `src/components/hangar/SchematicChip.tsx` (new), `src/components/HangarModal.tsx`, `src/components/WarrantBoardModal.tsx`, `src/components/DescentMapCanvas.tsx`, `src/components/CampaignMap.tsx`, `src/components/EndModal.tsx`, `src/components/SettingsModal.tsx`, `scripts/playtest.ts` (`--mode=scrip-audit`), `scripts/balance.ts`, plus the Bolas removal across `ordnanceCombat.ts`, `engineState.ts`, `chainCompiler.ts`, `balanceAnalyzer.ts`, renderers, `sprites.ts`, `audio.ts`, `moduleRoles.ts`

## Context & Observed Data
- After Phase 1 (decision record 0011) every former experimental module sat in the campaign Act tables. The campaign handed out the whole catalog by Act 4, and Act 1 opened with six projectiles. The Endless Dark (D-1..D-50) added nothing new to work toward, while the Final Maw (Refits) and the Eternal Light (Keystones) each had a persistent track. Players described the Endless Dark as a long slog.
- Cable-Cutter Bolas was the weakest identity in the roster: its niche (`boss_adds`, `pack_front`) overlapped Arc Spark, and its tether runtime was the source of the "infinite-loop damage sharing" trap in the module-design skill.
- There was no model of Brass Scrip earned per Endless Dark clear to price a new sink against.

## Decision
1. **Campaign pool (Acts 1–4)** teaches physical, Fire and Lightning ordnance. Act 1 is Rivet Bolt, Flak Canister and Arc Spark again. `getUnlockedModuleIdsForAct` never returns a schematic module (Act 4+ = `CAMPAIGN_MODULE_ARCHETYPES`). §2.3 coverage still holds: every scenario keeps at least one specialist answer by its first Act (bullet hell: Propwash Chaff; snipers: Soul-Shard Lance).
2. **Endless Dark Schematics** (`SCHEMATICS`). Each element's enabler comes before its payoff; the two elements alternate tiers; Nyx depths carry thematic pieces:

   | Depth | Schematics |
   |---|---|
   | D-5 | Hoarfrost Needle, Vitriol Ampoule |
   | D-10 | Carbon-Arc Searchlight, Rime Primer |
   | D-15 | Caustic Bellows, Vitriol Coating |
   | D-20 | Magneto-Snare, Cryo-Spire Beacon |
   | D-25 | Glacial Pincers, Delayed Afterburner |
   | D-30 | Blight-Wasp Swarm |
   | D-35 | Clockwork Escort |
   | D-40 | On Shatter |
   | D-45 | Alkahest Catalyst |
   | D-50 | reserved for the new archetypes in `docs/plans/ORDNANCE_EXPANSION_PLAN.md` |

3. **One gate.** `isModuleInDropPool` admits a schematic module only when its schematic is owned. Pools come from `getAllowedModuleIdsForAct(act, schematics)`: the engine stage pool, Bazaar shelves and rerolls (the pool is stored on the session), and bounty cache gear. Catalog generators called without a pool fall back to `DEFAULT_DROP_MODULE_ARCHETYPES`, which excludes every schematic module, including riveted slots on chassis whose lock affinity lists one. Owned items of schematic modules stay usable; owning an item never grants its schematic.
4. **Acquisition.**
   - **Buy** at the Hangar **Drafting Table** tab for Brass Scrip. The price is `SCHEMATIC_PRICE_CLEARS (3.5) × ENDLESS_SCRIP_PER_CLEAR_UNITS (90) × 2^((areaLevel − 1)/10)` at the tier depth (D-5 = 6,650 → D-45 = 106,405 Scrip).
   - **Veteran picks**: one free claim per populated tier the pilot cleared before it held schematics. Tracked per schematic id (`seenSchematicIds`), so a later update that adds a schematic to an already-cleared tier grants exactly one more pick, and a normal clear never does.
   - **Warrants**: about 20% of writs (`SCHEMATIC_OFFER_CHANCE`) advertise one schematic on an Endless Dark, Final Maw or Eternal Light contract, never on Act stages or Case File steps, max one per writ, never one already owned or already promised. Candidates include the next locked tier (early access to that schematic only). Once every reachable schematic is owned, writs stop advertising them. **A warrant never pays a schematic the pilot already owns**: if the advertised one was bought or claimed before the clear, `resolveSchematicPayout` pays another unowned one (skipping ids promised by other contracts or pending writs); if none is left, the contract pays no schematic. Offer cards show "Schematic: one you lack" in the substitute case and hide the chip when nothing is left (`previewSchematicPayout`).
   - A schematic only unlocks drops. No module copy is granted, and there is no shelving.
5. **Save v6.** `CampaignSaveState.schematics` (`owned`, `veteranPicks`, `seenSchematicIds`). The 5 → 6 step reconciles veteran picks from `clearedStageIds`; the sanitizer re-reconciles on every load (idempotent).
6. **Cable-Cutter Bolas cut.** Blueprint, `bolas` projectile type, tether pool and runtime, rendering, analyzer branch, role row, Act unlock and audit rows removed. Saved Bolas items convert to Arc Spark (same id, rarity, item level and salvage lock; affixes re-roll) via `RETIRED_MODULE_REPLACEMENTS`.
7. **Scrip model.** `npm run scrip-audit` runs the B-tier preset at D-5..D-45 (7 seeds, `human_avg`), salvages every collected drop and adds 0.05 Baron purses per clear. It fails unless one schematic costs 3–4.5 clears of measured income. `scripts/balance.ts` pins the static price model (Assertion 54b).

## Reasoning & Trade-offs
- **Why move existing modules rather than wait for new ones.** An empty shop would not fix the slog. The Ice and Acid families have the most rules (stacks, Freeze diminishing returns, Contagion, Hull Boil) and need 6+ sockets to pay off, which is exactly what Endless Dark weapons have. Moving them also shrinks the campaign catalog to a teachable size.
- **Why Searchlight and Magneto-Snare.** "Not just experimental": both are standard modules with strong Endless Dark themes (a searchlight in the dark, Nyx's Gravity Well) and they keep the campaign's niche coverage intact. Delayed Afterburner and Clockwork Escort are advanced specialists that read better once a pilot knows the core lanes.
- **Why Scrip and not a new currency.** The game already has Scrip, Forge tools, writs, Shards and Seals. Scrip is the one currency every Endless Dark clear pays.
- **No free copy, no shelving (review feedback).** The schematic's job is to open the module to drops; the chase for good rolls stays with loot. Shelving was cut to keep the Drafting Table simple.
- **No duplicate Scrip refunds.** A warrant should never hand over something already owned, so it substitutes an unowned schematic instead of paying Scrip, and simply stops offering once there is nothing left to give.
- **Accepted cost.** Pilots who used Ice/Acid modules in the campaign lose new drops of them until they reach D-5 (existing items are kept). Pilots with the old experimental flag on lose nothing they own.

## Rejected Alternatives
- **Schematic discounts as Bounty rewards**: replaced by schematics granted directly.
- **Paying owned warrant schematics as Scrip**: dropped in favour of substitution or no payout.
- **Granting a module copy with each schematic, and shelving**: cut after review.
- **Bounty-exclusive schematics**: gates optional content too hard.
- **Folding the experimental modules into campaign Acts** (Phase 1 interim state): left the Endless Dark with nothing to earn and made Act 1 crowded.
- **Granting the schematic when a pilot already owns an item of the module**: would hand veterans the whole shop and remove the goal.
- **Pricing from the Bazaar curve alone**: had no link to how fast players earn at depth; the measured income model replaces it.

## Verification & Revisit Triggers
- **Before / After Metrics**:
  - `npm test`: 285/285 (new `schematics.test.ts`, 31 tests: catalog, Act pools, gate over every generator, Bazaar and rerolls, bounty caches, buy/claim, veteran picks, warrant advertising, never paying an owned schematic, contract sanitizer, pricing, v5 → v6 migration incl. Bolas conversion).
  - `npm run balance`: 60/61. The one FAIL (Endless Dark DevKits `D30:A(1.47×)` above the 1.45× band) is identical on `main`.
  - `npm run scrip-audit`: overall median 90 units per clear (per-depth medians 71–145), 3.50 clears per schematic, PASS.
  - `npm run bounty-audit`: output identical to `main` (schematic advertising only runs when ownership is passed in).
  - `npm run combo-audit`: one FAIL (Ball Lightning + On Expire → Arc Spark), identical on `main`.
  - `npm run scenario-audit`: report-only gate list unchanged apart from small median shifts from removing Bolas.
  - `trigger-audit`, `mob-audit`, `boss-audit`, `elemental-audit`, `lint`, `build`: pass.
- **Revisit Triggers**:
  - Re-run `npm run scrip-audit` after any loot, salvage, drop-rate or Endless Dark pacing change; update `ENDLESS_SCRIP_PER_CLEAR_UNITS` if it fails.
  - When Phase 3–5 archetypes land, append them as `SCHEMATICS` rows (D-50 first); existing veterans get one pick per newly populated cleared tier automatically.
  - If telemetry shows most pilots finishing every tier before D-30, raise `SCHEMATIC_PRICE_CLEARS` toward 4.5.
