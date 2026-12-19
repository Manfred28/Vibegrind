# 0005 — Warrant Factions, Named Marks, Dossiers & Rook Calloway (Bounty Phase 1)

## Metadata
- **Date**: `2026-12-19`
- **Game/Balance Version**: `1.17.0` (no balance change)
- **Status**: `Accepted`
- **Affected Files**: `src/game/factions.ts`, `src/game/warrantDossier.ts`, `src/game/bounties.ts`, `src/game/radioChatter.ts`, `src/game/types.ts`, `src/game/glossary.ts`, `src/hooks/useWinghoundEngine.ts`, `src/game/engine.ts`, `src/App.tsx`, `src/components/{FactionCrest,WarrantDossierModal,RadioChatterOverlay,CampaignMap,DescentMapCanvas,EndModal,BountySealIcon,BazaarModal}.tsx`, `src/components/campaign/DescentLaunchBar.tsx`, `src/components/hud/HudEncounterStrip.tsx`

## Context & Observed Data
- `BOUNTY_FORGE_WORKSHOP.md` §1: contracts were faceless (six issuer labels nobody voiced), the rival hunter had no name and broke the house style ("Escrow", "Craft Orb" and stacked `!` in character lines), and Bounty runs had no calm story surface.

## Decision
- Four factions in `FACTIONS` (`post`, `underwriters`, `treasury`, `baron`) holding identity, crest, accent, variant weights, specialty tools, 12 mark names and voice pools (`offer/accept/clear/fail/rank_up`; `slighted/winback` optional for Phase 2).
- Phase 1 still auto-stamps contracts. The issuer comes from `getFactionForVariant` (§3 "Absorbs"). `BountyContract.factionId` / `markName` are optional; `sanitizeBountyContracts` backfills them, so `CAMPAIGN_SAVE_VERSION` stays `4`.
- `generateMarkName(factionId, bossKind, rng)` returns `{ name, hullClass }`; only `name` is stored, the hull class is re-derived from the primary boss.
- New speakers `odile_fairweather`, `aldous_thrimble`, `vellum_pike`, `rook_calloway` with SVG crests (`crestId`); `portraitUrl` is now optional.
- Warrant Dossier: queued in `App.tsx` for any contract created this session and shown only on the Campaign Map. Random dossiers respect the briefings setting; Odile's first-warrant dossier shows once regardless (it carries the plot, like authored Case Files in §4.5).
- Rook: tiered pools A (1–2), B (3–5), C (6+), post-arc (unused until Phase 5). Encounters are counted via `seenChatterIds` ids `rook_encounter_1..6`.
- Debrief stamps: "LOGGED: the *Mark* struck from the Underwriters' books." plus the issuer's `clear`/`fail` line, which is picked once at run end and stored on `BountyOutcomeSummary.issuerLine`.

## Reasoning & Trade-offs
- `generateMarkName` returns an object, not the bare string in the prompt sketch, so the stored name stays clean for stamps ("the Prudent Margin") while cards can still show the class suffix.
- Dossiers are derived from `activeBounties` (any contract with `createdAt` after app mount) instead of hooking every creation call site. This covers in-run drops, Bazaar purchases, the free starter warrant and dev tools with one code path.
- The first-warrant dossier names the real issuer and has Odile explain that the Post only franks and carries writs, so it works whichever faction issues the first contract.

## Rejected Alternatives
- A dedicated Rook counter field (needs a save bump; deferred to Phase 2's `warrantBoard.rival`).
- Extending `AirMailBriefingModal` with a speaker list: it would mix two code paths; a separate `WarrantDossierModal` copies its layout and styling instead.

## Verification & Revisit Triggers
- **Before / After Metrics**: `npm run lint`, `npm test` (adds `factions.test.ts`: mapping, seeded marks, sanitizer backfill, house-style lint over every faction/Rook/dossier line, ≤ 12-word in-flight callouts), `npm run build`, `npm run trigger-audit` all pass.
- **Revisit Triggers**: Phase 2 (writs replace auto-stamping, so `getFactionForVariant` becomes migration-only); painted portraits for the crest speakers; if dossiers stack awkwardly with first-time tutorials.
