# Play list

At most five questions a person can answer by playing, sorted by where they come up. Nothing waits for these; answer in your own words in any session. Rules: [`METHOD.md` §6](METHOD.md#6-the-play-list).

| Where | Look out for | If yes | If no |
|---|---|---|---|
| **Act 1, Stage 1-1 → 1-2 (fresh save)** | Does the zero-pause `On Hit` auto-equip + 2-card Hangar lesson make left-to-right chain order click on the first try? | Mark onboarding verified in [`FEATURES.md`](FEATURES.md) | Tighten `tutorialCopy.ts` / Hangar lesson cues |
| **Defense Bay (Act 4 / Endless Dark, `6+` EVA grid)** | Does a heavy Evasion grid feel excitingly slippery, or unfairly spike-prone compared to Hull/Shield hybrids? | Leave `evasion-heavy-grids` low priority | Promote `evasion-heavy-grids` to the next Fix |
| **Endless Dark D-35..D-40 (casual/mid build)** | Does hitting the `iLvl` lag while sitting on 30k+ unspent Brass Scrip feel like a fair farm wall or a missing Forge sink? | Approve & build `scrip-infusion-sink` ([`BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md)) | Log rejection in [`DECISIONS.md`](DECISIONS.md) and drop it |
| **Warrant Board & Case Files (Captain Rook + non-Stalker contracts)** | Do Rook's roaming dives and fixed-level Warrants feel fair, readable, and distinct from normal Endless Dark stages? | Mark Bounties/Rook human-verified; expand `pilot-audit` coverage | Tune Rook tell windows or contract payouts |
| **The Final Maw ↔ The Eternal Light (Crown I, M-5..M-10 & L-1..L-10)** | Do Solar Signet drop cadence (~2–4 Maw runs per Apex Solarius) and Catalyst refills pull you smoothly back and forth? | Close `twin-endgame-playtest` and wake `mythic-tier-rework` / `deep-maw-bounty-expansion` | Tune Signet/Catalyst rates or Crown I L-10 entry curve |
