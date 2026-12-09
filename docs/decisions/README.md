# Winghound — Mechanical Decision Records (`docs/decisions/`)

Records live here so agents and humans can inspect mechanical rationale **on demand** without loading historical essays into every session context. Add a new numbered record (`0002-...md`) whenever changing core combat formulas, scaling curves, trigger rules, or enemy roster mechanics, and register it in the table below.

| ID | Date | Version | Scope | Summary | Files |
| --- | --- | --- | --- | --- | --- |
| [0001](0001-chain-ceiling-and-endless-dark-rebalance.md) | 2026-12-09 | `1.15.0` | Combat, Chains, Endless Dark, Roster | Cross-modifier barrel saturation (4th+ mod), relaxed D1/D2 trigger chains, VTX boss cap & SAW/BNC revamp, static/live drift fixes, Endless Dark HP & Entry Ward, Act 2–4 roster polish, & Maw specialized chassis re-calibration | `chainCompiler.ts`, `catalog.ts`, `ordnanceCombat.ts`, `balanceAnalyzer.ts`, `progression.ts`, `engine.ts`, `act2SpiderCats.ts`, `act3MoltenCats.ts`, `act4SanctumCats.ts`, `defenseCompiler.ts`, `OrdnanceChainBench.tsx` |
| [0002](0002-experimental-ordnance-and-maw-chassis-balance.md) | 2026-12-09 | `1.15.0` | Experimental Ordnance, Maw Chassis | Clockwork Escort tune & model parity, Searchlight/Brittle Swarm calibration, & Maw Specialized Chassis re-tuned noticeably above Standard 9-Slot (`1.14×–1.40×`) with Broadhead Swarm restraint | `catalog.ts`, `ordnanceCombat.ts`, `chainCompiler.ts`, `balanceAnalyzer.ts`, `scripts/balance.ts` |
