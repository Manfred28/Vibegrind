# 0006 — Warrant Board, Sealed Writs, Payouts & Standing (save v5)

## Metadata
- **Date**: `2026-12-19`
- **Game/Balance Version**: `1.17.0`
- **Status**: `Accepted`
- **Affected Files**: `src/game/warrantBoard.ts`, `src/game/factionToolPools.ts`, `src/game/bounties.ts`, `src/game/bountyRewards.ts`, `src/game/craftOrbs.ts`, `src/game/factions.ts`, `src/game/types.ts`, `src/game/persistence/saveMigration.ts`, `src/game/persistence/storageKeys.ts`, `src/game/telemetry.ts`, `src/game/radioChatter.ts`, `src/game/warrantDossier.ts`, `src/game/glossary.ts`, `src/game/engine.ts`, `src/hooks/useSortieLoadout.ts`, `src/hooks/useWinghoundEngine.ts`, `src/components/WarrantBoardModal.tsx`, `src/components/CampaignMap.tsx`, `src/components/BazaarModal.tsx`, `src/components/EndModal.tsx`, `src/components/SettingsModal.tsx`, `src/components/hangar/ForgeWorkbench.tsx`, `src/components/CraftOrbIcon.tsx`, `src/App.tsx`, `scripts/balance.ts`

## Context & Observed Data
- Workshop Phase 2 (`BOUNTY_FORGE_WORKSHOP.md` §3.2, §4, §7, §9). Contracts were auto-stamped with a random type and paid a random orb from one global pool, so players mostly received tools they did not need and had no say in what they served.
- Analytic tools-per-clear model (`BOUNTY_ENCOUNTER_MODEL` in `bountyRewards.ts`, shared by the unit test and `npm run balance`): legacy rules land at **1.21 tools/clear**, matching the workshop's "~1.2" baseline.
- The §4.3 table taken literally (1 guaranteed tool + 25–40% bonus roll + unchanged in-run drop odds) models at **2.09 tools/clear**, above the resolved launch target of **~1.8** (D4.2, §10 Q4). The gap is mostly Convoy cargo pods (3 × 55%) and elite drops that the workshop's estimate did not count.

## Decision
- **Save v5** (`CAMPAIGN_SAVE_VERSION = 5`, migration step `4`): `warrantBoard` (`sealedWrits`, `pendingWrits`, `standing`, `caseFiles`, `rival`, `indemnityCounter`, `capstoneComplete`, `winback?`, plus `everHeld`, `requisition?`, `totalWritsUnsealed`), `forgeProgress.notesRecovered`, contract fields `advertisedTools` / `caseStepId` (plus `offerLine`, `contested`, `slightedFactionId`, `winback`), and `graft` / `infusion_core` inventory keys. Legacy contracts migrate in place with no `advertisedTools` and keep the old payout rules until served. Rook's encounter count is seeded from the Phase 1 `seenChatterIds` markers.
- **Sealed Writs**: warrant drops, Bazaar purchases and the free first warrant grant a writ. Cap 5 (sealed + pending); overflow pays `40 × currency level scale` Scrip with a toast. Unseal rolls 3 offers from 3 distinct factions (uniform), each with that faction's variant weights, the existing mutator eligibility and `getPrimaryBossKindForStage`, on distinct stages. Offers persist on the writ. Accept consumes the writ; at the active cap it is blocked with "Board full: serve or burn a warrant first." Burn refunds 25% of the writ's Bazaar price.
- **Payouts**: advertised tools are fixed at offer time from the faction specialty list (weighted by §6.2 base weights; the Baron's wildcard is a 50/50 entry that rolls the whole base table). On clear: every advertised tool, plus one bonus roll at 25/28/30/35/40% (`getBountyBonusToolChance`, Maw `orbLuckMult` applies) from the faction pool (§6.2 base weights, specialties ×3); a doubled Heist rolls it twice; the first-ever clear adds the scripted Temper instead of the bonus roll. In-run tool drops on v2 contracts roll the faction pool at **`V2_COMBAT_TOOL_DROP_MULT = 0.62`** of the legacy odds (boss, elite and Convoy cargo pods). The rival kill keeps its guaranteed tool.
- **Result**: **1.79 tools/clear at R1–3** (from 1.21). Each R4 contract adds one advertised tool (2.79 per R4 contract); with a single faction at R4 and offers spread over four issuers, a typical blended rate is ~2.0–2.3.
- **Standing**: gains 10/12/14/16/25 per §3.2, never negative. Ranks at 0/20/50/90/140. R2: dossiers gain a second personal line. R3: Faction Counters (Post Re-route once per writ at `60 × scale`; Underwriters Appraisal, free; Treasury Requisition: an Endless Dark Bazaar visit posts a slip for 1 Temper Flux at `180 × scale`, spent on the board; Baron shows a disabled "Swap Table · Coming soon"). R4: 2 advertised tools. R5: Post 4 offers per writ; Underwriters Indemnity (charged on reaching R5, then once per 3 Underwriters contracts a failure returns the best-iLvl half of the strongbox gear); Treasury Bullion Grade as a flag (`getTemperWardenIlvlStep`) for Phase 3; Baron R5 deferred to Phase 3.
- **Contested Claims**: 15% of writs replace one offer with a split card (rival prefers the Treasury/Baron pairing). The chosen side becomes the issuer and pays its tools; the other gets nothing, says a `slighted` line on the debrief, and its next offer within 3 writs carries +1 specialty tool and a `winback` line. Win-back offers are never contested.
- **Dossiers** now trigger on accept (the board creates the contract). Rook's tiers read `warrantBoard.rival.encounters` (counters: encounters, downed, escapedWithCrates).
- **Telemetry**: `writ_granted`, `writ_unsealed`, `contract_accepted`, `contract_burned`, `contract_result`, `rank_up` via `trackWarrantEvent`, gated by `telemetryEnabled`.

## Reasoning & Trade-offs
- The resolved launch volume (~1.8) is the binding decision; the per-roll numbers in §4.3 were the means to it. Scaling in-run drops keeps both the §4.3 bonus table and the guaranteed advertised tool intact, keeps the strongbox drop moments, and is a single constant to raise from telemetry, which matches §10 Q4 ("easier to raise volume than claw back power").
- Requisition lives on the board (a slip granted per Endless Dark Bazaar visit) rather than inside the Baron's stall: the counter belongs to the Treasury, which is the Baron's rival.
- Indemnity returns the highest-iLvl half so the perk is felt; it never returns tools or Scrip ("items only").
- The slim Campaign Map ribbon of active contracts stays as quick navigation; the board owns the full list (Burn, tools, tries).

## Rejected Alternatives
- Lowering the bonus roll below 25% to hit ~1.8: contradicts the §4.3 table and removes the "maybe more" moment on clear.
- Keeping in-run odds and accepting ~2.1: overshoots the resolved launch target before Forge v2 multiplies each tool's value.
- Sending warrant events to Firestore: its rules accept stage records only; widening them is a separate, reviewed change (tracked in `BACKLOG.md`).

## Verification & Revisit Triggers
- **Before / After Metrics**: tools/clear 1.21 → 1.79 (R1–3) / 2.79 per R4 contract (`npm run balance` row "Warrant Board v2 Payout Volume"; unit test `warrantBoard.test.ts`). Contested rate 15% ± 2.5% over 2,000 seeded writs. Faction pool draws within ±1.2 pp of weights over 20,000 seeded rolls.
- **Revisit Triggers**: Forge v2 (Phase 3) ships and Forge usage stays low (raise `V2_COMBAT_TOOL_DROP_MULT`); telemetry shows R5 reached far faster/slower than ~12 clears per faction; Phase 4 adds Maw/Light contracts (re-check the encounter model per pillar).
