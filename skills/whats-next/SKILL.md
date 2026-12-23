---
name: whats-next
description: Run a structured Winghound harness scan to answer "what's next?" (or after a major milestone). Checks stale scores, broken promises, vision dangers, one rotating gap search, active backlog triggers, and visual debt, ending in at most three concise proposals (Fix, Extend, Wild) without modifying game code.
---

# Running a Scan (`whats-next`)

The method is [`harness/METHOD.md`](../../harness/METHOD.md), section 1. Follow it strictly; this skill only says how to run it in Winghound.

1. Read:
   - [`harness/VISION.md`](../../harness/VISION.md)
   - [`harness/FEATURES.md`](../../harness/FEATURES.md)
   - [`harness/BACKLOG.md`](../../harness/BACKLOG.md)
   - [`harness/DECISIONS.md`](../../harness/DECISIONS.md)
   - [`harness/PLAYLIST.md`](../../harness/PLAYLIST.md)
   - [`harness/VISUALS.md`](../../harness/VISUALS.md)
   - Weak points & open items in [`ENEMY_ROSTER_AUDIT.md`](../../ENEMY_ROSTER_AUDIT.md) and [`docs/plans/BALANCE_HANDOFF.md`](../../docs/plans/BALANCE_HANDOFF.md)
2. Run `git log --oneline` since the date/commit of the last line in the scan log (`harness/BACKLOG.md`) to see what changed. Match it against **"Stale when"** in `harness/FEATURES.md`.
3. **Check claims in the code before you repeat them.** Docs fall behind when several PRs merge in quick succession.
4. Pick **one** of the four gap searches in `harness/METHOD.md` §1 that was **not** used last time (check the scan log):
   - *Walk the loop*
   - *Compare with the vision*
   - *Look for empty cells*
   - *Send in a fresh player* — start a subagent without your conversation history and give it only what a player sees (UI copy, tutorial/glossary text, chain readouts, stage order, screenshots/art). Never give it `harness/DECISIONS.md` or earlier scores.
5. Answer with at most the **three slots** (**Fix**, **Extend**, **Wild** — any slot may be a **cut** or merge; if the last 5 scans proposed no cut, consider one and say why not). Four lines per proposal:
   - What the player would notice
   - Why now
   - How big
   - What it risks
   Add one question from `harness/PLAYLIST.md` only if its answer would change a proposal. No tables of findings, no list of everything that is wrong.
6. Update `harness/BACKLOG.md` (add newly noticed items quietly, increment `Passed over` on unchosen items, and append one line to the scan log). Change nothing in the game.

**A proposal was chosen, or you are asked to go on alone?** Continue with [`harness/METHOD.md`](../../harness/METHOD.md), section 7 (*From idea to done*).

**Only adding, closing, or answering something?** Edit that one harness file and stop. When the designer reacts to something, record their words in [`harness/DECISIONS.md`](../../harness/DECISIONS.md) as they were said.
