# Decisions

Read this before you propose or design anything. **Never show this file to blind reviewers who score.**

Detailed mechanical rationale lives in [`docs/decisions/README.md`](../docs/decisions/README.md) (ADRs `0001`–`0018`). This file captures designer taste, explicit rejections, cross-cutting bent rules, and unbendable technical rules.

---

## Taste

The owner's own stances and recorded decisions, so new work aims at the designer's intent rather than an average.

| When | About | Words / Stance |
|---|---|---|
| 2026-12-22 | Endgame balance | Strong builds winning about 90% is fine; instantly deleting the screen is not ([`BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md)) |
| 2026-12-22 | Endless Dark pacing | No Pressure levels, no depth skipping, no hidden bounty scaling, and no general Endless enemy retune ([`BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md)) |
| 2026-12-22 | Theme escalation | Genre-escalating biomes (1930s aviation → spider caverns → molten core → ashen sanctum → endless void → eternal light) are an intentional creative choice — never flag as "AI slop" ([`winghound-craft-audit`](../skills/winghound-craft-audit/SKILL.md)) |
| 2026-12-22 | Critters first | "Critters First, Craft Second" (`70/30` animal over plane) — never hide the cat or dog inside a tiny cockpit dot ([`DESIGN_BIBLE.md` §1.1 & §2.1](../DESIGN_BIBLE.md#11-critters-first-craft-second-cats-over-planes)) |
| 2026-12-22 | Controlled game-breaking | "Balance is paramount, and so is joy" — prefer systemic guardrails (Overcharge Compression, Payload Overload, overlap caps) over blunt nerfs that sand off clever combos ([`DESIGN_BIBLE.md` §1.2](../DESIGN_BIBLE.md#12-combinatory-theorycrafting--controlled-game-breaking)) |
| 2026-12-22 | Grind & walls | Grind and fair progression walls are respected parts of Winghound; never silently soften walls with charity drops or invisible pity damage ([`DESIGN_BIBLE.md` §1.3](../DESIGN_BIBLE.md#13-intentional-grind-gear-up-curve--fair-progression-walls)) |
| 2026-12-22 | ARPG soak | Hull, Armor, Evasion, and Energy Shield absorbing chip hits is a pillar, not a bug; prefer longer telegraphs and grace over lower damage when something feels unfair ([`DESIGN_BIBLE.md` §1.5](../DESIGN_BIBLE.md#15-physical-risk-reward--bullet-hell-readability)) |
| 2026-12-22 | UI cleanliness | Keep player-facing UI free of raw telemetry spam, drop percentage tables, and EHP spreadsheets; put verification internals behind the opt-in Dev Extra Hover Info toggle ([`DESIGN_BIBLE.md` §3.4](../DESIGN_BIBLE.md#34-tactile-audio-controls--ui-cleanliness)) |
| 2026-12-22 | First-flight onboarding | Tutorials never pause combat (`ADR 0010`); explain in plain language with `<Term>` popovers rather than jargon badges |

---

## Decided while you were away

Choices an agent made alone. They are not the owner's taste. A row goes when the owner has seen it: a yes or no with a reason moves to the tables around this one.

| When | Feature | Chosen | Instead of | Why |
|---|---|---|---|---|
| — | — | — | — | *Empty — add rows here when working autonomously per [`METHOD.md` §7](METHOD.md#when-the-person-is-away)* |

---

## Said no to

| What | Why | Reopen if |
|---|---|---|
| PvP in every form | Winghound is a single-player aerial ARPG/bullet-hell | Never |
| Focus (slow-move) mode | Cut after playtests showed nobody used it ([`DESIGN_BIBLE.md` §3.4](../DESIGN_BIBLE.md#34-tactile-audio-controls--ui-cleanliness)) | A playtest explicitly asks for it |
| Map-wide loot vacuum | Physical crate collection under fire is a core risk-reward pillar (`DESIGN_BIBLE.md` §1.5) | Never |
| Weapon drops above `monsterLevel` | Premature chassis/slots trivialize content and make other drops redundant (`DESIGN_BIBLE.md` §1.4) | Never |
| Player bullet deletion / redirection (outside Chaff) | Breaks bullet-hell dodging (`ORD-R2`, [ADR 0011](../docs/decisions/0011-ordnance-niche-rules-and-schematics.md)) | Never (slow-only zones `>= 0.60×` are allowed) |
| Standing-still / passive-tanking modules (e.g. removed `Anchor Brace`) | Violates constant-motion dodge loop (`winghound-module-design` §1) | Never |
| Cable-Cutter Bolas | Cut in [ADR 0012](../docs/decisions/0012-endless-dark-schematics.md) (existing items migrated to Arc Spark) | A genuinely distinct non-overlapping niche emerges |
| Pressure levels, depth skipping, hidden bounty scaling | Rejected by owner ([`BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md), [ADR 0015](../docs/decisions/0015-payload-overload-and-fixed-bounty-levels.md)) | Owner asks to revisit |
| Neon cyberpunk / glossy 3D / realistic gray military jets | Banned visual clichés ([`DESIGN_BIBLE.md` §2.2](../DESIGN_BIBLE.md#22-art-direction--materials)) | Never |
| Green-screen combat cutouts as radio portraits | Replaced by 10/10 dedicated painted 1:1 portraits (`DESIGN_BIBLE.md` §4.4) | Never |
| Unowned Endless Dark Schematic modules dropping in normal pools | Schematics must be earned via Drafting Table / Warrants (`isModuleInDropPool`, [ADR 0012](../docs/decisions/0012-endless-dark-schematics.md)) | Never |

---

## Rules we bent

Mechanical exceptions and tuning decisions are logged in [`docs/decisions/README.md`](../docs/decisions/README.md) (`0001`–`0018`). Here are cross-cutting design rules bent on purpose:

| Rule | Where | What we gain | Go back if |
|---|---|---|---|
| `70/30` critter-over-craft silhouette | Boss Dreadnoughts (`DESIGN_BIBLE.md` §2.1) | Colossal aristocratic cat warlords fused into riveted brass dreadnought prows still read feline-first while feeling boss-sized | A boss drops below `7.5/10` cat-recognizability |
| Player ordnance never removes enemy bullets (`ORD-R2`) | Chaff (`chaff_flare`) | One dedicated defensive utility niche without trivializing bullet-hell across the whole catalog | Chaff becomes mandatory in `boss-audit` reachability |
| Top-down 6-o'clock enemy sprite orientation (`DESIGN_BIBLE.md` §4.3) | `hell_warlock`, `void_tuxedo` (and high-angle 3/4 bosses) | Readable expressive faces on hovering casters/duelists | Flagged as optional repaint debt (`portrait-mob-orientation`) if perspective clash bothers players |

---

## Rules that do not bend

Technical and architectural guardrails from [`AGENTS.md`](../AGENTS.md) — breaking these breaks the game or corrupts saves:

- **Engine layout**: `src/game/engine.ts` stays a thin shell; simulation logic belongs in `src/game/engine/*`, `src/game/world/*`, and `src/game/ordnance/*`.
- **Registries**: New arena hazards register in `HAZARD_REGISTRY` (`src/game/engine/hazardRegistry.ts`); pooled `PlayerBullet` defaults live in `playerBulletDefaults.ts` and fuse handlers in `BULLET_FUSE_HANDLERS`.
- **Ordnance Role Inventory & Niche Rules (`ORD-R1..R12`)**: Every blueprint has a row in `MODULE_ROLES` (`src/game/moduleRoles.ts`); changing an existing row requires a decision record in `docs/decisions/`. Secondary damage (`ORD-R12`) never crits, applies Charge, or recurses.
- **Drop-pool gate**: `isModuleInDropPool` (`src/game/schematics.ts`) is the only gate; unowned Endless Dark Schematics never drop; no experimental-flag shipping.
- **Persistence & Save Migrations**: Centralize keys in `storageKeys.ts`; any `CampaignSaveState` change bumps `CAMPAIGN_SAVE_VERSION` with a forward migration in `saveMigration.ts` (never discard saves).
- **UI Settings & Production Assets**: Mutate player settings via `useSettings()`; never commit telemetry dumps, playtest logs, or screenshots into `public/`.
- **Verification before merge**: `npm run lint`, `npm test`, `npm run build`, plus relevant audit scripts (`trigger-audit`, `mob-audit`, `boss-audit`, `balance`, `scenario-audit`, `pilot-audit`, `scrip-audit`, `engine-trace`).
