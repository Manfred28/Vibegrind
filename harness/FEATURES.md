# Features

Every feature family in Winghound, where its rules and scorecards live, what sets the bar, and what makes its judgement stale. Method: [`METHOD.md` §2](METHOD.md#2-scoring).

## Register

| Family | Rules | Scorecard | Best example | Last score | Played by a person | Stale when |
|---|---|---|---|---|---|---|
| **Bosses** (9 live + 4 T2) | [`winghound-boss-design`](../skills/winghound-boss-design/SKILL.md), [`DESIGN_BIBLE.md` §3.3](../DESIGN_BIBLE.md#33-fair-telegraphing--grace-windows) | [`ENEMY_ROSTER_AUDIT.md` §2 & §4B](../ENEMY_ROSTER_AUDIT.md) + `npm run boss-audit` | Arch-Baroness Nyx / Captain Rook | See boss summary below (`68/68` `boss-audit` PASS, 2026-12-23) | Partial (Act 1–4 played; recent Endgame/Rook bosses mostly sim-verified) | Hazards, Barnaby speed, Chaff, or boss scripts change |
| **Regular mobs, elites & swarms** (23 live + 12 T2) | [`winghound-enemy-design`](../skills/winghound-enemy-design/SKILL.md) | [`ENEMY_ROSTER_AUDIT.md` §1 & §4A](../ENEMY_ROSTER_AUDIT.md) + `npm run mob-audit -- --strict-uniqueness` | Skitter-Cat / Void-Walker Sphynx / Oracle Birman | `23/23` green, `0` overlap pairs, `6/6` Acts Anti-Strafe PASS (`spider_fang` & `void_maine_coon` `C+` Attack Uniq) | Partial (Act 1–4 & early ED played; Eternal Light Celestials unrecorded) | Arena bounds, mob AI, or wave tables change |
| **Ordnance modules** (projectiles, mods, multicasts, triggers) | [`winghound-module-design`](../skills/winghound-module-design/SKILL.md), `ORD-R1..R12` ([ADR 0011](../docs/decisions/0011-ordnance-niche-rules-and-schematics.md)), [`moduleRoles.ts`](../src/game/moduleRoles.ts) | `npm run scenario-audit` (8 scenarios, G1–G11) + `npm run trigger-audit` + `npm run balance` | Rivet Bolt (generalist bar), Sawtooth Disc / Arc Spark (specialists) | `balance` & `trigger-audit` PASS; `scenario-audit` at baseline (`151` accepted failures — trigger/multicast median noise) | Yes (core pool); Schematics & recent Overload unrecorded | `chainCompiler.ts`, `ordnance/*`, `catalog.ts`, or `moduleRoles.ts` change |
| **Weapon chassis & Forked Frames** | [`DESIGN_BIBLE.md` §5.1](../DESIGN_BIBLE.md#51-weapon-chassis--locked-slots), [ADR 0013](../docs/decisions/0013-forked-frames-branching-lanes.md), [ADR 0016](../docs/decisions/0016-casual-walls-and-honest-ratings.md) | `npm run balance` + `npm run pilot-audit` (whole-stage clear parity) | Standard 9-Slot (baseline), Maw Specialized Chassis | Forks cleared `26` & `30/48` vs `37/48` Standard at D-50 (watch, `v1.18.3`) | Not recorded since Forked Frames shipped | `chainCompiler.ts`, `catalog.ts`, or `forkedParity.ts` change |
| **Defense Power Cubes & Bulkhead** | [`DESIGN_BIBLE.md` §6](../DESIGN_BIBLE.md#6-airframe-defense-architecture-path-of-exile-inspired), [ADR 0018](../docs/decisions/0018-endless-defence-and-live-pilots.md) | `npm run balance` + `npm run pilot-audit` | Hybrid `Hull + Eva` / `Shield + Eva` grids | Endless cube scaling fixed (`v1.18.3`); heavy/pure Evasion (`6+` EVA) still weak | Partial (Act 1–4 & early ED; `4×4` Bulkhead & `v1.18.3` cubes unrecorded) | `defenseCatalog.ts`, `defenseCompiler.ts`, or enemy damage curves change |
| **Progression, Loot, Schematics & Forge v2** | [`DESIGN_BIBLE.md` §1.3–1.4 & §7](../DESIGN_BIBLE.md#7-campaign-act-levels-item-levels--tightened-loot-economy), [ADR 0007](../docs/decisions/0007-forge-v2-tools-notes-masterwork.md), [ADR 0012](../docs/decisions/0012-endless-dark-schematics.md) | `npm run scrip-audit` + `npm run pilot-audit` + [`BALANCE_REPORT.md`](../BALANCE_REPORT.md) + [Draft: Economy Loop](#draft-scorecard-economy--chase-loops) | Campaign Act 1–4 iLvl ladder + Drafting Table Schematics | Campaign & Schematics healthy; casual Endless gear lags stage level by D-35..40 ([`BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md)) | Partial (Forge v2 & Schematics unrecorded) | Drops, Craft Orbs, Bazaar, or enemy scaling change |
| **Warrant Board, Factions, Bounties & Case Files** | [`BOUNTY_FORGE_WORKSHOP.md`](../BOUNTY_FORGE_WORKSHOP.md), ADRs [0005](../docs/decisions/0005-warrant-factions-narrative-foundation.md)–[0009](../docs/decisions/0009-case-files-rook-duel-warrant-7.md), [0015](../docs/decisions/0015-payload-overload-and-fixed-bounty-levels.md) | `npm run bounty-audit` + `npm run pilot-audit -- --bounty` | Captain Rook Case File / Warrant No. 7 | Shipped `v1.17.0`; **only Stalker Hunt flown in `pilot-audit`** | Not recorded | `bounties.ts`, `warrantBoard.ts`, `bountyRewards.ts`, or mutators change |
| **Twin Endgame (*Final Maw* ↔ *Eternal Light* & Relics)** | [`ENDGAME_WORKSHOP.md`](../ENDGAME_WORKSHOP.md), [ADR 0004](../docs/decisions/0004-eternal-light-twin-endgame-and-keystone-relics.md), [ADR 0008](../docs/decisions/0008-endgame-bounties-maw-and-eternal-light.md) | `npm run balance` + `npm run boss-audit` + [Draft: Economy Loop](#draft-scorecard-economy--chase-loops) | Charybdis + 4-Track Refit Ledger | Automated checks pass; **human Figure-8 interplay unplaytested** | No | `mawUpgrades.ts`, `eternalLight.ts`, Signet/Catalyst drops, or Keystone Relics change |
| **Sky Events (Wave Modifiers)** | [`DESIGN_BIBLE.md` §8](../DESIGN_BIBLE.md#8-sky-events-wave-modifiers-design-rules) | Five generic questions ([`METHOD.md` §2](METHOD.md#2-scoring)) + `npm run wave-audit` | Gilded Baron (`treasure_cat`) & Hold the Line | `wave-audit` green; never scored on G1–G5 | Yes (earlier build) | `waveModifiers.ts` or arena bounds change |
| **Onboarding, UI, Hangar & Build Guidance** | [`DESIGN_BIBLE.md` §3.2 & §3.4](../DESIGN_BIBLE.md#34-tactile-audio-controls--ui-cleanliness), [ADR 0010](../docs/decisions/0010-first-flight-onboarding.md), [ADR 0015](../docs/decisions/0015-payload-overload-and-fixed-bounty-levels.md) | Five generic questions + `tutorialCopy` word-limit tests + build rating accuracy gate | Plain-Language Chain Readout & Forge Anvil Stage | `v1.17.0–1.18.3` clarity & defeat-diagnostics passes shipped; fresh-player test pending | Partial (older UI played; `v1.17.0` onboarding & defeat diagnostics unrecorded) | Hangar, HUD, tutorials, glossary, or `buildAdvisor.ts` change |
| **Visuals & Art Craft** | [`DESIGN_BIBLE.md` §2 & §4](../DESIGN_BIBLE.md#2-critters-first-art-direction--color-grammar-603010), [`winghound-asset-generation`](../skills/winghound-asset-generation/SKILL.md), [`winghound-craft-audit`](../skills/winghound-craft-audit/SKILL.md) | [`VISUALS.md`](VISUALS.md) + [`DESIGN_BIBLE.md` §4.4](../DESIGN_BIBLE.md#44-living-asset-quality-register-mandatory-honest-evaluation) | Barnaby & 3-frame Boss Sheets (`A`, `9–10/10`) | `39/39` feline sprites `>= 7.5/10`, `35/35` animated, `10/10` portraits; 4 boss specials `C+` procedural | Yes (spot-checked) | Any sprite, icon, VFX, or backdrop is added/edited |
| **Audio & Narrative / Radio** | [`docs/AUDIO_PIPELINE.md`](../docs/AUDIO_PIPELINE.md), [`winghound-craft-audit`](../skills/winghound-craft-audit/SKILL.md) Pillar 3 | Five generic questions + craft audit | 8-track adaptive WebAudio score (`B+`) | Audio `B+`; radio dialogue flagged for LLM-cadence tells ([`BACKLOG.md` §11](../BACKLOG.md#11-narrative-story--voice-revamp-queued)) | Partial | `radioChatter.ts`, `audio.ts`, or `musicEngine.ts` change |

---

## Bosses summary

Full mechanical, visual, and fingerprint ratings live in [`ENEMY_ROSTER_AUDIT.md` §2 & §4B](../ENEMY_ROSTER_AUDIT.md#2-act--endgame-bosses-9-live-in-enemy_archetypes) (do not duplicate columns here).

| Boss (`kind`) | Audit & Roster Grade | Still valid? | Played in current form |
|---|---|---|---|
| **Baron von Whiskers** (`boss_zeppelin`) | `A/A/A/A` · `boss-audit` PASS (`5.8` hits/14s) | Yes (special attack art `C+` procedural) | Yes (pre-360°; 360° pass unrecorded) |
| **Arachne von Silk** (`boss_arachne`) | `A/A/A/A` · `boss-audit` PASS (`9.7` hits/14s) | Yes (special attack art `C+` procedural) | Partial |
| **Ignis von Vulcan** (`boss_ignis`) | `A/A/A/A` · `boss-audit` PASS (`9.4` hits/14s) | Yes (special attack art `C+` procedural) | Partial |
| **Lord Purr-dition** (`boss_purrdition`) | `A/A/A/A` · `boss-audit` PASS (`6.9` hits/14s) | Yes (special attack art `C+` procedural) | Partial |
| **Arch-Baroness Nyx** (`boss_nyx_void`) | `A/A/A/A` · `boss-audit` PASS (`9.1` hits/14s) | Yes (Forms I–V Sanctuary/Stagger) | Not recorded |
| **Leviathan-Cat Charybdis** (`boss_maw_leviathan`) | `A/A/A/A` · `boss-audit` PASS (`10.3` hits/14s) | Yes (`M-15+` mutations & `M-20+` hijacks shipped in `mawDeepEvents.ts`, playtest tuning pending) | Not recorded |
| **Arch-Seraph Solarius** (`boss_solarius_light`) | `A/A/A/A` · `boss-audit` PASS (`17.4` hits/14s) | Yes (near `18.0` hit-density ceiling — watch) | Not recorded |
| **Grand Sovereign Bullion** (`boss_vault_king`) | `A/A/A-/A` · `boss-audit` PASS (`12.7` hits/14s) | Yes (Vault Lockboxes added 2026-12-23) | No |
| **Captain Rook** (`boss_rook`) | `A/A/A/A` · `boss-audit` PASS (`7.3` hits/14s) | Yes (first roaming boss grammar) | No |

---

## Draft scorecard: economy & chase loops

For progression sinks, crafting loops, Bounty payouts, and Twin Endgame interplay (where combat audits alone do not capture player motivation). **Not used yet.** Calibrate against one loop we agree works well (Campaign Act 1–4 iLvl ladder) and one with a known gap (Endless Dark D-35..40 casual Scrip sink) before trusting it.

| Line | Question | Ask | How |
|---|---|---|---|
| L1 Clear target | G4 | Can a player see what to farm next without a wiki or dev hover? | Judged from Map, Hangar, and Debrief screens |
| L2 Real wall, fair ladder | G3 | Does a weak build hit a readable wall, and can intentional farming break it without charity drops? | Measured via `npm run pilot-audit` (casual vs. strong win curves) |
| L3 Earned sink | G1 | Does every currency (Scrip, Craft Orbs, Shards, Seals, Signets) have a meaningful spend at the tier where it piles up? | Measured: unspent currency balances across a climb |
| L4 Distinct pull | G2 | Does this loop reward a different decision than re-running the highest normal stage? | Judged (e.g., risk/escrow, deterministic target, structural unlock) |
| L5 No runaway | G5 | Do strong builds stay challenged (~90% win, not instant screen-delete) when using this loop? | Measured via `npm run balance` & `npm run pilot-audit -- --group strong` |
