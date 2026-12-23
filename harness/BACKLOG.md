# Backlog

Lean active scan queue of unshipped Winghound work. Rules: [`METHOD.md` §5](METHOD.md#5-the-backlog). Done means deleted.

Detailed specs, checklists, and historical shipped logs live in [`../BACKLOG.md`](../BACKLOG.md), [`../docs/plans/BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md), and [`../ENEMY_ROSTER_AUDIT.md`](../ENEMY_ROSTER_AUDIT.md). Weak points of a single boss or mob stay in [`../ENEMY_ROSTER_AUDIT.md`](../ENEMY_ROSTER_AUDIT.md); this queue points there.

Nothing here is agreed unless noted. **Passed over** counts the scans that looked at an item and did not choose it.

## Bigger ideas

| Name | What and why | Kind | Wakes when | Passed over |
|---|---|---|---|---|
| `scrip-infusion-sink` | Let players spend Brass Scrip in the Forge to raise item `iLvl` up to their deepest cleared stage. Fixes deep Endless Dark casual gear lag (`iLvl 65–69` on `Lv 78` stages with ~31k unspent Scrip). Details: [`BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md) | Fix | Now: owner approves new economy sink | 0 |
| `twin-endgame-playtest` | Playtest and tune *The Final Maw* ↔ *The Eternal Light* Figure-8 interplay (Solar Signet cadence, Catalyst refills, Crown I L-10 wall, L-10 loot shower). Details: [`../BACKLOG.md` §3](../BACKLOG.md#playtest--iterate-twin-endgame-interplay-the-final-maw--the-eternal-light-queued) | Fix | Human plays Crown I Maw ↔ Eternal Light loop | 0 |
| `story-voice-revamp` | Rewrite `radioChatter.ts` to remove LLM em-dash/pun tells, and add non-combat narrative surfaces (Act briefing cards, Pilot's Logbook, Hangar/Bazaar beats). Details: [`../BACKLOG.md` §11](../BACKLOG.md#11-narrative-story--voice-revamp-queued) | Extend | A polish/craft sprint opens, or fresh-player scan flags radio noise | 0 |
| `evasion-heavy-grids` | Make heavy/pure Evasion (`6+` EVA) Defense grids competitive without buffing 2-EVA hybrids; model ES-recharge uptime in `defenseCompiler.ts`. Details: [`../BACKLOG.md` §10](../BACKLOG.md#10-defense-bay--pillar-tuning) | Fix | Defense Bay or Keystone Relics are touched | 0 |
| `mythic-tier-rework` | Un-table Legendary (`mythic`) tier with bespoke mechanical twists per modifier and signature airframe mechanics per chassis (never pure stat multipliers). Details: [`../BACKLOG.md` §3](../BACKLOG.md#legendary-mythic-tier-rework-tabled--deferred-to-session-12c) | Extend | Twin Endgame Figure-8 loop is playtested and tuned | 0 |
| `deep-maw-bounty-tuning` | Playtest and tune shipped `M-11+` Deep Maw events, Crushing Depth × rotating Lanterns, Blackout Trench fog, Sunken Apex pacing, and Bounty arena geometry/variants (`mawDeepEvents.ts`, `bounties.ts`). Details: [`../BACKLOG.md` §13](../BACKLOG.md#areas-to-iterate--tune-during-playtesting-queued) | Fix | Human plays `M-11+` Maw & non-Standard Bounties | 0 |
| `alternating-dual-projectile` | Reward slotting two distinct Attack Projectiles side-by-side without a Trigger (Alternating Volley / Crossfire Combo), plus global/backward Breech Tuners. Details: [`../BACKLOG.md` §4 & §11](../BACKLOG.md#4-ordnance-chain-mechanics-to-explore) | Wild | Next ordnance expansion pass | 0 |
| `engine-unification-r12` | Replace hand-copied `simulateStage` in `scripts/playtest.ts` with `scripts/lib/headlessEngine.ts` so all audits fly the real `WinghoundEngine`. Details: [`../BACKLOG.md` §12 R12](../BACKLOG.md#engine--simulation-extendability) | Fix | Next engine/audit refactor pass | 0 |

## Smaller things

| Name | What and why | Kind | Wakes when | Passed over |
|---|---|---|---|---|
| `scenario-audit-trigger-scoring` | Fix `scenarioAudit.ts` trigger/multicast median baseline noise that drives most of the 151 accepted baseline failures. Details: [`BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md#balance-test-improvements) | Fix | Now: before adding new triggers or multicasts | 0 |
| `pilot-audit-bounties-ci` | Extend `pilot-audit` to fly non-Stalker bounties, record casual gear past D-35, and wire `pilot-audit` into `.github/workflows/deploy.yml`. Details: [`BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md#balance-test-improvements) | Fix | Next balance or CI pass | 0 |
| `d35-d50-fork-watch` | Monitor casual D-35 (`43%`), strong D-50 (`60%`), and Forked Frames at D-50 (`26` & `30/48` vs `37` Standard). Details: [`BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md#2-smaller-items) | Fix | `scrip-infusion-sink` lands or Forked Frames are tuned | 0 |
| `split-bullet-mob-cleanup` | Rework `spider_fang` and `void_maine_coon` (`C+` Attack Uniqueness on split-bullets) and T2 `calico_bomber` snare twist. Details: [`ENEMY_ROSTER_AUDIT.md` §1 & §4A](../ENEMY_ROSTER_AUDIT.md) | Fix | Next mob workshop | 0 |
| `boss-special-art-pass` | Replace the 4 `C+` procedural Act 1–4 boss special-attack placeholders (Yarn-Ball, Silk-Trap Loom, Meteor Slam, Crimson Hose) with painted 1930s gouache art. Details: [`VISUALS.md`](VISUALS.md) | Fix | Next art generation pass | 0 |
| `portrait-mob-orientation` | Repaint `hell_warlock` and `void_tuxedo` to top-down 6-o'clock orientation. Details: [`ENEMY_ROSTER_AUDIT.md` §3](../ENEMY_ROSTER_AUDIT.md#3-baseline-status--remaining-future-queue) | Fix | Next art generation pass | 0 |
| `prekeyed-sprite-pipeline` | Migrate legacy `#00FF00` JPEG assets (~75 MB) to pre-keyed transparent PNG/WebP to remove runtime keying and edge ringing. Details: [`../BACKLOG.md` §1](../BACKLOG.md#1-visuals--art-polish) | Fix | Asset build/bundle size becomes a bottleneck | 0 |
| `tech-debt-r1-r11` | Move remaining enemy metadata into registry (`R1`), move balance invariants into Vitest (`R7`), seedable `world.rng` (`R3`), break 18-file enemy/campaign import cycle (`R11`). Details: [`../BACKLOG.md` §12](../BACKLOG.md#12-engineering--maintainability-tech-debt-re-audited--dec-2026) | Fix | Dedicated refactor sprint | 0 |
| `react-hooks-ui-shells` | Consolidate `<ModalShell>`/`DevToolsContext` (`R9`) and split `useSortieLoadout`/`useWinghoundEngine` to clear ~120 oxlint React warnings (`R8`). Details: [`../BACKLOG.md` §12](../BACKLOG.md#react-ui--hooks-cleanup) | Fix | Next UI refactor sprint | 0 |

## Asleep

Only the owner wakes these.

| Name | What | Why it sleeps |
|---|---|---|
| `recorded-studio-audio` | Replace procedural WebAudio foley & 8-track synth score with recorded studio stems | Procedural WebAudio (`B+`) already fits Winghound's zero-dependency bundle |
| `multiplayer-coop` | Two-player co-op or leaderboards | Winghound is a single-player aerial ARPG/shmup |

---

## Scan log

| Date | Gap search used | Proposed | Chosen |
|---|---|---|---|
| 2026-12-23 | Empty cells (cadence map) | Initial Winghound harness setup, no proposals made | — |
