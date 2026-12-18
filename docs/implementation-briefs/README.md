# Implementation Briefs: Gameplay Review (Dec 2026)

These briefs came out of a gameplay and codebase review. Each brief can be pasted on its own as the opening prompt for an implementation session. Each one gives the goals, the reasoning behind them, decisions already made, and practical tips.

| # | Brief | Priority | Depends on |
|---|---|---|---|
| 01 | [Full 360° Arena Conversion](01-full-arena.md) | P0 (direction-setting) | — (pairs well with 05/R1) |
| 02 | [Hitbox Tightening + Near-Miss Skim Feedback](02-hitbox-skim.md) | P1 (small, high feel value) | — (do before or alongside 01) |
| 03 | [Enemy Attack Differentiation (360°-native patterns)](03-enemy-patterns.md) | P1 (iterative, multi-PR) | 01 phase 1 |
| 04 | [New-Player Readability & UI Clarity Pass](04-ui-clarity.md) | P1 | — |
| 05 | [Maintainability Refactor Plan](05-refactor-plan.md) | P2, ongoing (some steps unblock 01/03) | — |

## Shared context: decisions already made

- **Genre stance.** Winghound/Vibegrind is an ARPG and bullet-hell hybrid on purpose. Hull, Armor, Evasion and Energy Shield soaking some hits is a pillar, not a bug. The game is balanced around taking chip damage, and a few near-impossible moments are acceptable because they aren't one-shot punishing. Do **not** rebalance toward one-hit-kill purity.
- **Screen.** The game stays 16:9 (1280×720 world) and becomes a **full 360° arena** (Option A). Vertical-shmup assumptions (player anchored at the bottom, enemies from the top) go away. Phones play in landscape.
- **Focus / slow-move mode.** It was cut because nobody used it in practice. Don't bring it back unless a later playtest asks for it.
- **New systems.** Avoid adding systems the player has to learn (for example, a graze meter). Prefer feedback that explains what already happened.
- **Silk Scarf.** It isn't really part of the game right now. Don't design around it.
- **"Clean flying" loot bonus.** Parked idea: slightly better loot rolls for no-hit waves. It's only worth doing if it can be stated in one plain sentence on the stage-end screen and doesn't fight the hit-soak balance. Not scheduled.

## Verification (every brief; see AGENTS.md)

Run `npm run lint`, `npm test` and `npm run build`. For combat, enemy, wave or balance changes, also run `npm run trigger-audit`, `npm run mob-audit` and `npm run boss-audit`. For scaling changes, also run `npm run balance`. Follow the Auto-PR workflow in AGENTS.md.
