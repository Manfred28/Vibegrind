# Winghound — Warrants, Factions & Forge Workshop

> **Status**: All phases (0–5) are implemented (decision records `docs/decisions/0005`–`0009`); draft 4 of the design is kept below as the reference.
> **Draft 4 changes**: re-validated against `main` @ `09707ce` (v1.17.0: 360° arena, spawn director, readability pass). Added §0 and **Phase 0** (Swarm → Pincer Swarm, High-Altitude zoom), plus arena and readability notes for Phases 1–5.
> **Draft 3 changes**: all §10 questions resolved: capstone moves to M-5 (Nyx → Charybdis), so Case Files become Phase 5 after endgame Bounties (Phase 4); launch volume ~1.8 tools per clear; weapon Masterwork is a chosen base stat, not a slot; Rook's Tips are now core (§5.3a); endgame currency band 15–25%.
> **Draft 2 changes**: Awaken/Legendary dependency removed → **Masterwork** pinnacle (§6.5). Bounties across the Maw & Eternal Light moved **into scope** (§8, Phase 4). Added **Contested Claims** (§4.7), **pillar currency in endgame strongboxes** (§8.4) and **telemetry** hooks (§4.8, §6.7).
> **Baseline**: `main` @ `09707ce` (v1.17.0; originally drafted against `acb1128`) (Bounties: 6 variants · 16 mutators · Escrow · Locked Loadout; Forge: 6 Craft Orbs; `CAMPAIGN_SAVE_VERSION = 4`).
> **Companion docs**: `story.md` (voice bible, house style) · `ENDGAME_WORKSHOP.md` (Idea 3 Escalating Sky-Contracts, §3B Chassis Infusion) · `DESIGN_BIBLE.md` · `BACKLOG.md` §8.
> **Goal**: Turn Bounties from an interchangeable modifier-dungeon into a story-carrying contract system, and turn the Forge from a slot machine into something players aim and build toward. The doc ends with **self-contained implementation prompts (§9)** that an agent can pick up phase by phase.

How to use this doc: §1 is the diagnosis. §2–§7 are the design. Each design section ends with **Decisions**. Every decision has a recommended default, and the §9 prompts assume those defaults. Change a default here and the prompts change with it.

---

## 0. v1.17.0 arena check (draft 4)

`main` turned combat into a **full 360° arena** (`DESIGN_BIBLE.md` §1.5/§3.3): Barnaby starts in the centre; every regular spawn goes through `engine/spawnDirector.ts` (0.9s edge chevron, ≥220px safe entry, walled edges remapped, 0.65s entry grace); regular units hover on standoff rings; bosses stay top-anchored but aim 360°. The same release added the readability pass (HUD fade over danger, one text block at a time, `<Term>` glossary, progressive disclosure).

**The faction, writ, Forge and story design is unaffected**: it lives in menus, dossiers and spoils. Mutator by mutator:

| Mutator | Verdict in the 360° arena | Action |
| :--- | :--- | :--- |
| `swarm` (*Full-Stage 360° Swarm*) | **Lost its identity.** "Enemies from all four edges with warnings" is now how every wave spawns, so the mutator is just "more enemies". | **Rework → Pincer Swarm** (Phase 0) |
| `high_altitude` | 0.80× zoom shrinks sprites and bullets below the readability envelope on landscape phones, now that the hitbox is 8px and players read skim sparks. Bigger arena + ring hovering also makes it mostly a relief mutator. | **Retune** (Phase 0) |
| `canyon_corridor`, `low_ceiling` | Good. The spawn director already restricts entries to open edges, so they now *change where threats come from*, which is a stronger identity than before. (Cosmetic: canyon bulkheads still scroll vertically; tracked in `BACKLOG.md` §9b.) | Keep |
| `eye_of_storm` | Good. A tightening calm pocket plus 360° standoff rings is a strong combination. | Keep |
| `crosswind` | Good; the Hold beacon is already centred for the arena. | Keep |
| `ricochet_walls`, `emp_squall`, `bounty_rival`, `flak_barrage`, `ace_squadron`, `overcharged_munitions`, `volatile_elites`, `armored_fleet`, `twin_link`, `overdrive_airspace` | Already direction-agnostic or arena-neutral. | Keep |

### 0.1 Pincer Swarm (replaces "360° Swarm" for both the Sky Event and the Bounty mutator)
- Each burst arrives from **two opposite edges at once** (top+bottom or left+right, alternating axis per burst), 2 units per side (same 4 units per burst as today, so density and loot stay balanced). Every unit still goes through the spawn director's warning pipeline, so the player sees two chevron groups light up on opposite edges and escapes along the perpendicular axis.
- With canyon/low-ceiling walls, `resolveOpenEdge` remaps walled edges. The existing incompatibility rules (canyon+swarm, low_ceiling+swarm) stay.
- Copy: Sky Event name **"Pincer Swarm"**, rule "Squadrons close in from opposite edges at once"; Bounty mutator **"Full-Stage Pincer Swarm"**, rule "Every burst closes from two opposite edges at once". The id stays `swarm` (no save change).

### 0.2 High-Altitude Theater retune
- Camera zoom 0.80 → **0.875**, so bounds become `[-91..1371] × [-51..771]` (~1.14× area). Sprites and bullets stay legible on phones.
- To keep it from being a pure relief mutator: regular enemy standoff anchors sit **+15% farther** from Barnaby, so snipers duel at range in the open sky ("Thin air, long sightlines"). Implemented as a standoff radius multiplier read from `arenaBounds.kind === 'high_altitude'` in `pickStandoffPoint`.
- Rule copy: "Wide open sky: more room to manoeuvre, but formations hold at long range".

### 0.3 Notes carried into Phases 1–5
- **Progressive disclosure**: the Warrant Board entry appears only once the player has held a writ or contract. The Forge Notes drawer appears after the first note. The Swap Table appears once the player owns 3+ tools. The Masterwork bench appears once *The Seal* is recovered (until then, show one locked line inside the Notes drawer).
- **Glossary**: add `<Term>` entries (`src/game/glossary.ts`) for *Writ, Standing, Strongbox, Forge Tool, Masterwork, Case File*.
- **One text block at a time**: dossiers are pre-sortie modals, never in-combat text. In-combat faction and Rook lines go through radio chatter, which already waits behind briefings.
- **Rook duel (Phase 5)**: Rook is a roaming diver, so his duel should be the first truly **non-top-anchored** boss: dives come from any edge with spawn-director-style edge chevrons, and strafing lanes centre on the tracked bearing (`bossAimAxis`). It must pass `boss-audit`'s arena-presence and safe-spot checks.
- **Capstone (Phase 5)**: Nyx and Charybdis are top-anchored bosses that already work in the arena, so no change.
- **Enemy removal**: any new enemy logic (Rook) must use `pendingRemoval` / `compactEnemies`, never splice in a loop.

## 1. Diagnosis (what's wrong today)

### Bounties
| Symptom | Evidence in code |
| :--- | :--- |
| Every contract is interchangeable: a random variant + random mutator stamped on a random cleared stage. | `createBountyContract` (`src/game/bounties.ts`) |
| Issuers exist only as labels; nobody speaks for them. | `BOUNTY_VARIANT_LABELS[*].issuer` |
| The one calm story surface is turned off for Bounty runs. | `airMailBriefings.ts:166` returns `null` when `isBountyRun` |
| The rival hunter has no name, history or arc, and its lines break the house style (em-dash rhythm, many `!`, "Escrow"/"Craft Orb" in a character's mouth). | `BOUNTY_RIVAL_LINES` (`radioChatter.ts`) |
| The player has no say in which contract they get, and no reason to prefer one issuer over another. | Warrant drop → auto-create contract |
| No in-world reason exists for why warrants appear in the Endless Dark. | — |
| Relevance stops at iLvl 96 unless the player buys the Maw escalation upgrade. | `BOUNTY_MAX_ILVL_CAP = 96` |

### Forge
| Symptom | Evidence in code |
| :--- | :--- |
| Orbs come from one weighted pool, so players mostly receive orbs they don't need. | `rollRandomCraftOrb` |
| Volume is low (~1–1.5 orbs per Bounty clear), so each orb is a small one-off button press. | `getBountyClearOrbChance`, `getBountyCombatOrbDropChance` |
| Rerolling (Flux Caliper) is a blind slot machine: no choice, no partial progress. | `applyRerollOrbToModule` |
| **Hidden frustration:** Temper Forge rebuilds the module from scratch, so a rarity bump silently rerolls every affix. | `applyUpgradeOrbToModule` → `createModuleItem(..., true, ...)` |
| **Hidden frustration:** Rivet-Breaker destroys the riveted module instead of freeing it. | `applyRemoveLockedSlotFromWeapon` |
| Duplicate and outgrown gear has no Forge use; it can only be salvaged for Scrip. | — |
| Crafted items stop at iLvl 96, so beloved items die once the Maw and Eternal Light begin. | `MAX_CRAFTED_ITEM_LEVEL = 96` |
| Nothing ties crafting to the story. | — |

**Root cause shared by both**: rewards are random and faceless. The fix is the same for both: give the rewards an **author** (an issuer with a face and a specialty) and give the player a **choice** (which contract, which tool, which affix).

---

## 2. Narrative frame: "The Salvage Claims"

### 2.1 Why warrants exist in the Endless Dark
`story.md` establishes that Arch-Baroness Nyx is salvaging the downed fleets of Acts 1–4 and refitting them in Eclipse brass. Those hulls still have owners upstairs:
- The **Cloudline Underwriters** already paid out insurance claims on them and want them sunk before anyone can prove they still fly.
- The **Imperial Sky-Treasury** considers every brass plate Crown property and wants it recovered.
- The **Gilded Baron** wants the cargo, the grudges settled, and a cut of everything.
- The **Winghound Post**, the old guild of armed air-mail couriers, is the only body licensed to *serve* a warrant below the crust.

A **warrant** is a legal writ: *"the bearer is licensed to bring down hull X wherever found."* Bounty contracts are therefore the upper world's answer to Nyx. They become part of the main plot instead of a side grind.

### 2.2 Why the warrants find Barnaby
Uncle Buster was **Winghound No. 7**. Barnaby flies Buster's plane, under Buster's tail-markings, carrying Buster's guild seal (the existing `BountySealIcon`). The Post's sorting office sees "B., Winghound No. 7" back in service and starts routing writs to him. Barnaby plays along: the writs pay, and the Post's dispatch archive might hold Buster's last route.

This links the Bounty layer straight to the central Buster mystery without touching the main campaign spine.

### 2.3 Where it pays off
- Each faction's **Case File** (§5) ends with a recovered page of **Buster's Forge Notes**, which unlocks a crafting technique (§6.4). Story progress directly opens up Forge depth.
- The capstone, **Warrant No. 7 — "Buster's Last Writ"** (§5.4), is an unserved warrant Buster signed out twelve years ago, aimed "at the bottom of the dark." Serving it foreshadows the Final Maw and the Eternal Light reveal that Buster reached the other side.

### 2.4 House-style constraints (from `story.md` §1)
- Characters never say *escrow, orb, iLvl, rarity, mutator, variant, standing, farm*. Diegetic substitutes: *strongbox, crates, tools, tempering flux, the guild's books, good word, writ, run*.
- In-flight callouts are ≤ 12 words with at most one `!`. Story goes in dossiers, the Warrant Board, the Forge and the EndModal.
- UI labels may use mechanical terms (e.g. "Standing", "Forge Tool"); character lines may not.

**Decisions**
- **D2.1** Adopt "Salvage Claims" + "Winghound No. 7" as canon. *Default: yes.* Also append a short §2 summary to `story.md`'s realm table under "Side Thread".

---

## 3. The Four Issuers (factions)

The six existing issuer labels collapse into four factions. Each has a face, a voice, preferred contract types and a **Forge specialty**. The specialty is the lever that fixes orb randomness.

| Faction (id) | Face & voice | Prefers (variant weights) | Forge specialty (advertised payouts) | Absorbs old labels |
| :--- | :--- | :--- | :--- | :--- |
| **Winghound Post** (`post`) | **Postmistress Odile Fairweather**, elderly whippet who ran Buster's dispatch desk. Brisk, warm, postal diction (*franked, route, sorting, dispatch*). Calls Barnaby "No. 7" until she learns better. | standard 45 · stalker_hunt 35 · convoy 10 · double_boss 10 | **Weapon work**: Socket Punch, Rivet-Seal, Rivet-Breaker | Anonymous Dockmaster, Cloudline Harbor Patrol |
| **Cloudline Underwriters** (`underwriters`) | **Mr. Aldous Thrimble**, Persian actuary. Unfailingly polite, speaks in risk (*exposure, premium, act of weather, regrettable*). Pays promptly; never says "kill". | double_boss 40 · standard 30 · boss_rush 15 · stalker 15 | **Affix work**: Calibrator, Graft Torch | Inter-Stratum Insurance Syndicate |
| **Sky-Treasury Audit Desk** (`treasury`) | **Undersecretary Vellum Pike**, Siamese clerk reporting to Grand Sovereign Bullion. Memo-cold (*per directive, remit, arrears, in triplicate*). | convoy 45 · double_boss 25 · standard 20 · boss_rush 10 | **Level work**: Temper Flux, Infusion Core | Imperial Sky-Treasury Audit Desk |
| **Gilded Baron's Off-Manifest Office** (`baron`) | **The Gilded Baron** (existing speaker). Wheedling, transactional (*margin, off-manifest, cash on the barrel*). | black_market_heist 40 · boss_rush 35 · standard 15 · double_boss 10 | **Grid work + wildcards**: Gyro-Aligner, plus 1 random tool of any type | Unstamped Smuggler Guild, Gilded Baron (Personal Grudge) |

Notes:
- Variant weights replace `rollRandomBountyVariant` per faction. Global frequencies stay close to today's because factions are offered evenly (§4.1).
- The Vault King (Grand Sovereign Bullion) becomes the Treasury's enforcer. A Treasury Case File step can use the Vault King as the target, which reuses existing content.
- Every faction gets a voice pool of 3–4 lines each for: `offer` (on the Warrant Board), `accept`, `clear`, `fail` and `rank_up` (per rank). Lines live in a new `src/game/factions.ts` and follow §2.4.

### 3.1 Portraits
Three new speakers (Odile, Thrimble, Pike) need portraits. The game's portraits are painted gouache JPGs that an agent cannot produce.
- **Default (D3.1)**: ship each faction with an **SVG insignia crest** portrait (postal horn & wings / umbrella & ledger / crown & balance scale / gilded anchor) in the same frame as the radio portraits, and a `portraitUrl?` slot ready for painted art later. Reuse the existing Gilded Baron portrait.

### 3.2 Standing
Each faction keeps a **Standing** score (UI term) per save. There is no decay, no timers and no dailies. Standing only goes up, and only from that faction's contracts.

| Event | Standing |
| :--- | :--- |
| Clear: standard | +10 |
| Clear: stalker_hunt / convoy_intercept | +12 |
| Clear: double_boss / black_market_heist (not doubled) | +14 |
| Clear: boss_rush, or Heist doubled | +16 |
| Clear: authored Case File contract | +25 |
| Failure / retreat | +0 (never negative) |

| Rank | Threshold | Unlocks (all factions) | Faction signature at this rank |
| :---: | :---: | :--- | :--- |
| 1 | 0 | Faction contracts appear on writs | — |
| 2 | 20 | **Case File part 1** posted; dossiers gain a second line of personal flavor | — |
| 3 | 50 | **Faction Counter** service on the Warrant Board (§4.4); Case File part 2 | — |
| 4 | 90 | Case File part 3 (finale, Forge Note reward). Faction contracts on writs show **2 advertised tools instead of 1** | — |
| 5 | 140 | Faction signature perk (perks below) | **Post** *Franked Writs*: writs show 4 options instead of 3 · **Underwriters** *Indemnity*: once per 3 Underwriters contracts, a failure returns half the strongbox (rounded down, items only) · **Treasury** *Bullion Grade*: Temper Flux at Sky Warden grants +5 iLvl instead of +3 · **Baron** *Preferred Client*: Swap Table ratio improves (§6.3) |

Pacing target: about 3 clears for R2, 5 for R3, 8 for R4 and 12 for R5 per faction. A player doing about 25–35 Bounties across the Endless Dark finishes 2–3 Case Files naturally. Because Bounties continue into the Maw and Eternal Light (§8), the remaining Case Files, R5 perks and the capstone land in the early-to-mid endgame.

**Decisions**
- **D3.1** Insignia crests now, painted portraits later. *Default: yes.*
- **D3.2** Four factions (not six). *Default: yes.*
- **D3.3** Standing never decays and has no timers. *Default: yes.*

---

## 4. Bounty system v2: The Warrant Board

### 4.1 Sealed Writs (choice replaces auto-stamping)
- A warrant drop (existing `getWarrantDropChance` and pity, unchanged) now grants a **Sealed Writ** instead of auto-creating a contract. Bazaar warrant purchases and the first free warrant also grant a writ.
- Writs are stored as a count: `sealedWrits` (cap **5**; extra drops convert to 40 Brass Scrip × currency level scale, with a toast).
- **Unsealing** a writ (Warrant Board) rolls **3 contract offers from 3 different factions** (4 with Post R5). Each offer shows: faction crest + issuer, **Mark name** (§4.2), stage, variant, mutator, advertised tool(s), Standing gain, and a one-line dossier from the faction's `offer` pool.
- The player **accepts 1**. The others are discarded, and the writ is consumed on accept, not on unseal. Closing the board leaves the rolled offers pending on that writ (persisted), so a player can't reroll by closing and reopening.
- Accepting at the active cap (`getMaxActiveBounties`) is blocked with "Board full: serve or burn a warrant first."
- **Burning** an active contract: discards it and returns 25% of a writ's Bazaar price in Scrip. This replaces the dead-end of being stuck with an unwanted contract.
- Faction selection for the 3 offers is uniform among factions, excluding any faction with a currently pending authored Case File contract (that faction's Case File step is offered on its own instead; §5).

### 4.2 Named Marks (cheap flavor that pays a lot)
Every contract targets a named hull: *"Wanted: the* Prudent Margin*, refitted Armada dreadnought."*
- Name = faction name-table pick (12 per faction, flavored: Underwriters → *Prudent Margin, Act of Weather, Settled Claim*; Treasury → *Remittance, Sovereign Lien, Ninth Ledger*; Baron → *Velvet Rebate, Off-Manifest*; Post → *Return to Sender, Dead Letter, Second Delivery*), plus a class suffix from the primary boss kind (`boss_zeppelin` → "Armada dreadnought", `boss_arachne` → "brood-carrier", `boss_ignis` → "foundry cruiser", `boss_purrdition` → "sanctum barge", `boss_nyx_void` → "Eclipse flagship", `boss_vault_king` → "treasury vault-ship").
- Shown on the contract card, the dossier, the HUD encounter strip (`HudEncounterStrip.tsx`) during the boss, and the EndModal stamp ("LOGGED: the *Prudent Margin* struck from the Underwriters' books.").
- Purely cosmetic: no stat changes. (Mark *traits* are optional, §8b.)

### 4.3 Payouts (advertised and guaranteed)
Replaces "no guaranteed orb" with a payout the player can plan around.

| Component | Today | v2 |
| :--- | :--- | :--- |
| Advertised tool(s) | — | **1 guaranteed** (2 at faction R4). Type is fixed at offer time, chosen from the faction specialty list (Baron's "wildcard" rolls any type at offer time, so it is still known before accepting). |
| Clear bonus roll | 42–66% for a random orb | **Reduced to 25–40%** (standard 25% · heist 28% · convoy/stalker 30% · double_boss 35% · boss_rush 40%; Maw `orbLuckMult` still applies), rolled from the **faction pool** (specialties weighted ×3, everything else ×1) |
| Combat tool drops into the strongbox | boss 24% / elite 4.8% from the global pool | Same odds, rolled from the faction pool |
| First-ever Bounty clear | scripted Temper Forge | scripted Temper Flux (unchanged intent) |

Expected tools per clear go from ~1.2 to **~1.8** (about 2.3 at faction R4, with two advertised tools). The increase is deliberately modest: §6 makes every tool worth much more (Temper keeps affixes, Calibrator lets you choose, the Swap Table removes dead tools), and Bounties now run through the endgame (§8), so clears are more frequent too. Tune upward from telemetry (§4.8) if Forge use stays low. The rarer tools (Socket Punch, Infusion Core) stay gated: they can be **advertised** only by their faction, and appear at ≤ ×1 weight elsewhere.

Gear spoils, iLvl scaling, Warden boosts, Escrow, locked loadouts, the 1-attempt rule and Maw upgrades are **unchanged**.

### 4.4 Faction Counters (Rank 3 service)
On the Warrant Board, each R3+ faction has a counter:
- **Post**: *Re-route*: reroll one pending writ's offers once per writ (cost: 60 Scrip × level scale).
- **Underwriters**: *Appraisal*: before accepting, preview the strongbox's guaranteed gear count and top possible iLvl for an offer (pure information, free).
- **Treasury**: *Requisition*: buy 1 Temper Flux per Endless Dark Bazaar visit for 180 Scrip × level scale.
- **Baron**: opens the **Swap Table** (§6.3). The Swap Table is reachable from the Bazaar at any rank; R3 only adds the board shortcut.

### 4.5 Dossiers (re-enable the calm story surface)
- **Accepting** a contract shows a compact **Warrant Dossier** card. Reuse `AirMailBriefingModal` layout and styling with a "WARRANT" stamp variant: issuer crest, Mark name, 1–2 lines (faction `accept` pool), stage art, CTA "Stamp the Chart".
- **Launching** a random contract shows no modal; the dossier was seen on accept. **Authored** Case File contracts show their bespoke dossier on launch as well.
- Respect the existing briefings setting: when briefings are off, skip random-contract dossiers but **still show** authored Case File dossiers once (they carry the plot).
- `airMailBriefings.ts` keeps returning `null` for Bounty runs; dossiers are a separate code path.

### 4.6 Where the board lives
A **Warrant Board** panel opens from the Campaign Map (where Bounty seals already render) with a brass-and-cork pinboard look. It shows sealed writs (unseal button), pending offers, active contracts (with Burn), the four faction crests with Standing bars and next-rank perk, and Case File progress. It replaces any current "active bounties" list UI. The Bazaar warrant purchase gets a "Writ added to your Warrant Board" confirmation.

### 4.7 Contested Claims (a choice with a story)
- **15%** of unsealed writs replace one offer with a **Contested Claim**: two factions both claim the same Mark. The card is split down the middle, showing each faction's crest, advertised tool(s) and a one-line pitch from each issuer.
- Accepting asks **"Serve the writ for…"** and the player picks one faction. That faction gets the Standing and its advertised tool(s) on clear. The other faction gets **nothing and loses nothing** (Standing never drops), but its issuer delivers a one-line sour remark (new `slighted` voice pool) on the debrief.
- **Win-back**: the slighted faction's next offer within the next 3 writs carries **+1 advertised tool** (one of its specialties) and a `winback` dossier line ("We may have undervalued your exposure, No. 7.").
- Never pairs a faction that has a pending authored Case File step. Never contests authored contracts.
- Why: it adds tension and character interplay (Treasury vs. Baron is the natural rivalry) with zero punishment and almost no new systems.

### 4.8 Telemetry (respecting `telemetryEnabled`)
Emit through the existing `src/game/telemetry.ts` pipeline: `writ_unsealed` (factions offered, contested?), `contract_accepted` (faction, variant, mutator, advertised tools, contested side), `contract_burned`, `contract_result` (clear/fail, Standing after, tools granted), `rank_up`. These events are the data behind tuning Standing thresholds and payout volume after launch.

**Decisions**
- **D4.4** Contested Claims at 15% with win-back, no penalties. *Default: yes.*
- **D4.1** Writ → pick 1 of 3. *Default: yes.* (Alternative: keep auto-stamping and only add issuers. Cheaper, but loses most of the agency gain.)
- **D4.2** Guaranteed advertised payout, ~1.8 tools per clear at launch. *Resolved: yes.*
- **D4.3** Burn refund 25%. *Default: yes.*

---

## 5. Authored content: Case Files, the Rival, the Capstone

Authored contracts use the existing variant and mutator engine with fixed parameters. They add **no new mechanics** except the rival duel (§5.3).

### 5.1 Case File format
```
CaseFileSpec { id, factionId, title, steps: CaseStepSpec[3], rewardForgeNoteId }
CaseStepSpec { id, requiredRank, stageId | 'frontier', variant, mutatorIds: [1–2], markName,
               dossierLaunch: {speaker, lines[]}, debriefClear: {speaker, lines[]},
               firstClearReward: { tools: CraftOrbId[], scrip?: number } }
```
- A step becomes available when the faction reaches `requiredRank` (R2/R3/R4) **and** the previous step is cleared. When available, it is posted directly to the Warrant Board as a free pending offer (no writ needed). It still counts toward the active cap.
- Stage `'frontier'` resolves at post time to the highest cleared Endless Dark stage, keeping the step relevant whenever it's reached.
- Failing an authored step leaves it on the board (authored steps ignore the 1-attempt rule) but still forfeits that run's strongbox.
- Step 3 rewards the faction's **Forge Note** (§6.4).

### 5.2 The four Case Files (outlines; final lines to be written in the implementing PR, following §2.4)
1. **Post: "Dead Letters"**. Odile finds mail-sacks from Buster's last route in a refitted Armada hull. *(1) standard + crosswind on an Act 1 refit · (2) stalker_hunt + emp_squall, chasing the courier-killer that took the sacks · (3) convoy_intercept + ace_squadron, recovering the sorting-hull itself.* Reveal: Buster's route ledger ends at "No. 7: serve at the bottom of the dark." → **Note: Rivet Reclaim**.
2. **Underwriters: "Act of Weather"**. Thrimble's firm paid out on six "lost" Armada hulls that are flying again under Nyx. *(1) double_boss + overcharged_munitions · (2) boss_rush + armored_fleet · (3) double_boss with Nyx as companion + volatile_elites.* Reveal: Nyx files her salvage claims through the Underwriters under a false name. → **Note: Graftwork**.
3. **Treasury: "In Triplicate"**. Pike audits Ignis's brass shipments flowing down to Nyx's yards. *(1) convoy_intercept + canyon_corridor · (2) convoy + flak_barrage · (3) standard whose finale boss is the **Vault King**, sent by Pike's own superiors to bury the audit.* Reveal: the Treasury itself sold Nyx the plate. → **Note: Infusion**.
4. **Baron: "Off the Books"**. The Baron wants revenge on a rival fence and cheats Barnaby twice along the way. *(1) black_market_heist + bounty_rival · (2) boss_rush + ricochet_walls · (3) black_market_heist starting pre-doubled + twin_link.* Reveal: the rival fence is Rook Calloway's paymaster (sets up §5.3). → **Note: Swap Ledger** (unlocks Swap Table ratio upgrades and the "chosen tool" swap; §6.3).

### 5.3 The Rival: Rook Calloway
- **Who**: lurcher, ex-Winghound struck off the guild rolls, flies the *Sable Lurcher* (black-lacquer racer). Card-sharp charm, betting diction (*odds, ante, house, fold*). Never says "loot" or "escrow" ("your crates", "the strongbox").
- **Distinct from Nyx**: Nyx is the cool, grand-stakes Derby rival; Rook is small-stakes, funny and mercenary. He's never a world threat.
- **Random encounters**: the existing `bounty_rival` mutator now *is* Rook. Track `rival.encounters`, `rival.downed`, `rival.escapedWithCrates`. Lines come from tiered pools that escalate by encounter count:
  - **Tier A** (encounters 1–2): introduction, he learns Barnaby's name.
  - **Tier B** (3–5): "Buster signed my license. Then he tore it up."
  - **Tier C** (6+): grudging respect, with a bet on every run.
  - **Post-arc**: friendly competition. Same mechanic, warmer lines, and **Rook's Tips** (§5.3a).
- **Arc trigger**: after the Baron Case File step 2 **or** 5 total Rook encounters (whichever first), post the Rival Case File **"Calloway's Ante"**:
  1. **stalker_hunt** where the stalker is Rook (reuse the stalker framework with the rival's sprite and tuned HP).
  2. **standard + bounty_rival** at increased snatch aggression; downing him reveals he's paid by Nyx to keep warrants off her refits.
  3. **The Duel**: a one-off **Rook mini-boss fight**. A 3-phase encounter built from the existing rival entity: Phase 1 dive-and-snatch against decoy crates; Phase 2 strafing runs with telegraphed lanes; Phase 3 a "last ante" frenzy. It must pass `npm run boss-audit` and use the standard boss scoop windows.
  - **Outcome**: Rook folds, hands over the guild copy of **Warrant No. 7**, and switches to post-arc lines. Reward: a Socket Punch plus a cosmetic "Sable trim" Logbook badge (badge optional if the Logbook isn't built yet).
- **Sprite**: the rival already has a sprite. The duel reuses it with phase overlays. **D5.1** decides whether to commission a painted duel portrait.

### 5.3a Rook's Tips (post-arc)
Rook stays a competitor, not a squadmate, but one who now owes Barnaby a favor.
- Once the arc is complete, **every 5th writ unsealed** gets an extra offer from a random faction, introduced by a Rook radio line ("Heard the Treasury's paying double on a barge near you. Don't say I never folded for you.").
- It stacks with Post R5 up to a hard cap of **5 offers**. It never applies to authored or contested offers.
- The `bounty_rival` mutator still spawns him as a crate-snatcher, now with post-arc lines ("Race you to the strongbox, No. 7.").
- Persist a `rival.writsSinceTip` counter in `warrantBoard.rival`.

### 5.4 Capstone: Warrant No. 7, "Buster's Last Writ"
- **Unlocks** when all four faction Case Files and "Calloway's Ante" are complete.
- **Single authored contract** at **M-5**, the Maw's first Charybdis depth: boss_rush of **Nyx Form V → Leviathan-Cat Charybdis**. Mutators: overcharged_munitions + a second mutator chosen by the player from 3 (a callback to Heist). Nyx makes her stand at the threshold she's been guarding; Charybdis is what Buster's writ was really about.
- **Debrief**: Odile reads Buster's note: the writ was never against a ship. It was a license to cross "the bottom of the dark", which Buster served himself. Points toward the Maw and the Eternal Light. Barnaby keeps the seal.
- **Reward**: the **Winghound Seal** (D5.2), a permanent unlock: the Forge's mastery technique, **Masterwork** (§6.5), plus a guaranteed Infusion Core.
- **Placement (resolved)**: M-5, where the "bottom of the dark" line lands literally. Once its prerequisites are met but the player hasn't reached the Maw yet, the Warrant Board shows the writ pinned and sealed: "Serve at the bottom of the dark." That doubles as a teaser for the Maw. By the §3.2 pacing, most players finish the prerequisites in the early endgame anyway.
- **Duel tuning**: the Nyx → Charybdis pairing is authored, so the "Charybdis is never in a rush" rule (§8.2) doesn't apply. Charybdis arrives at 85% HP with no Taunt Tier modifiers, and the pair must pass `npm run boss-audit` back to back, including ES/Hull carry-over pacing between the two fights.

**Decisions**
- **D5.1** Duel uses the existing rival sprite with overlays; no new painted art required to ship. *Default: yes.*
- **D5.2** Capstone reward is the Masterwork technique. *Default: yes.*
- **D5.4** Capstone at M-5 with Nyx Form V → Charybdis. *Resolved.*
- **D5.3** Authored steps ignore the 1-attempt rule. *Default: yes* (story content should never be lost to one bad run).

---

## 6. Forge v2: tools you aim

### 6.1 Tool roster (renamed "Forge Tools" in UI; was "Craft Orbs")
Keep the `CraftOrbId` type name internally to limit churn, but extend it. **UI copy** says "Forge Tools" everywhere (Satchel, toasts, EndModal, tutorials).

| Id | UI name | Effect (v2) | Change |
| :--- | :--- | :--- | :--- |
| `upgrade_mod` | **Temper Flux** | +1 rarity (Standard→Brass→Ace→Sky Warden) or +3 iLvl at Sky Warden (+5 with Treasury R5). **Keeps existing affixes**; a rarity bump *adds* the extra affix slots the new rarity grants, rolled fresh, instead of rerolling all of them. Brass→Ace adds 1 affix, or 2 on a 38% roll to match today's 2–3 spread. | **Fixes the hidden reroll.** Modules and cubes. |
| `reroll_mod` | **Calibrator** | Rolls **3 candidate affix sets** and shows them side by side with the current set. Pick one or **keep current** (the tool is consumed either way). With the *Hold* option the player locks 1 current affix, which then appears in all 3 candidates; Hold costs **2** Calibrators. | Slot machine → decision. |
| `graft` *(new)* | **Graft Torch** | Sacrifice a donor module of the **same `ModuleKind`** (or a donor cube of the same pillar) to copy **one chosen bonus affix** onto the target, replacing **one chosen** target affix. Value is re-scaled to the target's rarity and iLvl through the existing affix roller's range (rolled at the 75th percentile of that range). Duplicate stats are disallowed. Requires Forge Note *Graftwork*. | Gives duplicate drops a purpose. |
| `infusion_core` *(new, rare)* | **Infusion Core** | Sacrifice a **higher-iLvl item of the same category** (weapon↔weapon, module↔module, cube↔cube) to raise the target's iLvl to the donor's (capped by §6.6). Everything else stays: slots, rivets, Socket Punch, affixes (affix values rescale to the new iLvl). Requires Forge Note *Infusion*. | Implements `ENDGAME_WORKSHOP.md` §3B. |
| `add_socket` | Socket Punch | Unchanged. | — |
| `lock_upgrade_mod` | Rivet-Seal | Unchanged. | — |
| `remove_locked_mod` | Rivet-Breaker | Unchanged by default. With Forge Note *Rivet Reclaim*, the freed module returns **to cargo intact** instead of being destroyed. | Story-unlocked upgrade. |
| `tune_cube_synergy` | Gyro-Aligner | Unchanged. | — |

Rarity tiers stay as today. Sky Warden stays the top craftable tier and the Bounty/Maw signature. **Nothing in this design depends on the Legendary (`mythic`) tier**: Forge tools keep skipping mythic-aspect items exactly as Temper does today, and the plan works the same whether mythics ship or are cut.

### 6.2 Base weights (used for faction pools and the "any" wildcard)
| Tool | Weight |
| :--- | :---: |
| Temper Flux | 18 |
| Calibrator | 20 |
| Rivet-Seal | 16 |
| Rivet-Breaker | 12 |
| Gyro-Aligner | 14 |
| Graft Torch | 12 |
| Socket Punch | 5 |
| Infusion Core | 3 |

The faction pool multiplies that faction's specialties by ×3. Tools whose Forge Note is still locked (Graft Torch, Infusion Core) can still **drop**, so players see them coming, but are flagged "Technique unknown: recover Buster's notes" in the Satchel. *Alternative:* exclude them until unlocked (D6.2).

### 6.3 The Swap Table (no dead tools)
Run by the Gilded Baron, reachable from the Bazaar and from the Warrant Board at Baron R3.
| Trade | Base ratio | With Forge Note *Swap Ledger* | Baron R5 (*Preferred Client*) |
| :--- | :---: | :---: | :---: |
| Any 3 tools → 1 **random** tool (excluding Socket Punch and Infusion Core) | 3:1 | — | — |
| Any N tools → 1 **chosen** common tool (Temper, Calibrator, Rivets, Gyro, Graft) | locked | 4:1 | 3:1 |
| Any N tools → 1 **chosen** Socket Punch or Infusion Core | locked | 8:1 | 6:1 |

The player picks which tools to give up. Every trade has a confirm step that shows exactly what is consumed.

### 6.4 Buster's Forge Notes (story-unlocked techniques)
A **"Buster's Forge Notes"** drawer in the Forge tab shows 5 torn notebook pages with recovered/missing state. Each page has a short in-voice note from Buster: workshop diction, fond, a little cryptic; written per `story.md` §3.
| Note | Source | Unlocks |
| :--- | :--- | :--- |
| *Rivet Reclaim* | Post Case File | Rivet-Breaker returns the module to cargo intact |
| *Graftwork* | Underwriters Case File | Graft Torch usable |
| *Infusion* | Treasury Case File | Infusion Core usable |
| *Swap Ledger* | Baron Case File | Chosen-tool swaps at the Swap Table |
| *The Seal* | Capstone | Masterwork (§6.5) |

Calibrator choice, Hold and the Temper fix are **not** gated: they're quality fixes everyone gets.

### 6.5 Masterwork (mastery, the pinnacle sink; no new rarity tier)
Barnaby stamps Buster's Winghound Seal into a finished piece. It's a deliberate, deterministic upgrade on top of Sky Warden, and it doesn't add a sixth tier.
- **Eligibility**: Sky Warden modules, Power Cubes and weapons only. **Max 1 Masterwork per item.** Items with a mythic aspect are excluded.
- **Cost per stamp**: 1 Infusion Core + 1 Socket Punch + 300 Brass Scrip × currency level scale. A deliberately rare, expensive sink for the two scarcest tools.
- **Module / Power Cube**: the player **chooses one bonus affix** to become **Masterwork**: its value ×1.5, computed from the current value and rescaled on Infusion like any affix. It renders with a small gold seal glyph and "Masterwork" in the tooltip.
  - Calibrator always holds the Masterwork affix for free, so it can't be rerolled away.
  - Graft can't copy a Masterwork affix (as donor), and can't overwrite one (as target).
  - Temper's +iLvl at Sky Warden keeps it.
- **Weapon**: the player **chooses one base stat** to Masterwork: `damageMult` ×1.12, **or** `cadenceMult` ×1.10 (keep `cooldownMult = 1 / cadenceMult` in sync), **or** `overchargeBonus` +0.15. Slot counts are **never** touched: the 9-slot standard cap and the 10-slot Heavy Ten-Bore identity are deliberate (Session 11), and an extra slot would erode both.
  - **Balance gate**: `npm run balance` must show no archetype exceeding its current S+ ceiling by more than 6%. If one does, scale that stat option down until it passes, and report the final values in the PR.
- **UI**: a "Winghound Seal" bench in the Forge (locked with flavor text until *The Seal* is recovered), showing a Before → After preview, with a two-step confirm.
- **Item fields**: `masterworkAffix?: ModuleBonusStatKey` on modules/cubes; `masterwork?: true` on weapons. Both are optional, so sanitizers default them to absent.

### 6.6 Crafting iLvl ceiling
Replace the constant `MAX_CRAFTED_ITEM_LEVEL = 96` with `getCraftItemLevelCap(save)`:
`max(96, highestLootIlvlReached)` capped at **140**, where `highestLootIlvlReached` is the max of the Endless Dark frontier loot level, the Maw depth loot level and the Eternal Light Crown loot level already computed elsewhere. Temper and Infusion both respect it. This keeps crafting alive through the Maw and Eternal Light without letting crafting outrun progression.

### 6.7 Telemetry (respecting `telemetryEnabled`)
`forge_craft` (tool, target category, rarity, iLvl, choice taken: candidate index / kept current / hold used), `forge_swap` (given, received), `forge_note_recovered`, `masterwork_applied` (category, affix or weapon effect). These are the data behind tuning §6.2 weights and Swap ratios.

**Decisions**
- **D6.1** UI rename to "Forge Tools". *Default: yes.*
- **D6.2** Locked-technique tools still drop. *Default: yes.*
- **D6.3** Temper keeps affixes. *Default: yes.*
- **D6.5** Masterwork as the pinnacle (no Legendary dependency); weapon effect is a chosen base stat, never slots. *Resolved: yes.*
- **D6.6** Dynamic crafting cap up to 140. *Default: yes.*

---

## 7. Data model & save migration

`CAMPAIGN_SAVE_VERSION` goes 4 → 5 (Phase 2) and 5 → 6 (Phase 3 only if it adds fields beyond those listed here; prefer landing all fields in v5). Add the forward step in `CAMPAIGN_MIGRATIONS` (`src/game/persistence/saveMigration.ts`), never discard old saves.

```ts
// types.ts additions
type FactionId = 'post' | 'underwriters' | 'treasury' | 'baron';

interface BountyContract {           // existing, extended
  ...existing fields;
  factionId?: FactionId;             // migration: derive from variant via §3 "Absorbs" table
  markName?: string;                 // migration: generate
  advertisedTools?: CraftOrbId[];    // migration: [] (legacy contracts keep old payout rules)
  caseStepId?: string;               // authored contracts only
}

interface PendingWrit { id: string; offers: BountyContract[]; rerolled?: boolean }

interface WarrantBoardState {
  sealedWrits: number;               // migration: 0
  pendingWrits: PendingWrit[];       // max 5 total writs (sealed + pending)
  standing: Record<FactionId, number>;
  caseFiles: Record<string, { clearedSteps: string[]; completed: boolean }>;
  rival: { encounters: number; downed: number; escapedWithCrates: number; arcComplete: boolean };
  indemnityCounter: number;          // Underwriters R5
  capstoneComplete: boolean;
}

// warrantBoard also carries: winback?: { factionId: FactionId; writsRemaining: number }  (§4.7)
// ModuleItem / PowerCubeItem: masterworkAffix?: ModuleBonusStatKey · WeaponItem: masterwork?: true  (§6.5)

interface ForgeProgressState {
  notesRecovered: ForgeNoteId[];     // 'rivet_reclaim' | 'graftwork' | 'infusion' | 'swap_ledger' | 'the_seal'
}

interface CampaignSaveState {
  version: 5;
  ...existing;
  warrantBoard?: WarrantBoardState;
  forgeProgress?: ForgeProgressState;
}
```
- `CraftOrbInventory` gains `graft` and `infusion_core` (sanitizer defaults them to 0).
- Existing active contracts migrate in place: faction derived, mark generated, no advertised tools. They keep today's payout rules until served.
- All new localStorage keys (if any) go in `storageKeys.ts`.
- Settings toggles (if any) go through `useSettings()`.

---

## 8. Bounties across the endgame (in scope, Phase 4)

Bounties become a layer across the whole endgame instead of an Endless Dark side activity. The Endless Dark stays the place where they're introduced and most frequent.

### 8.1 Warrant sources
| Pillar | Source | Chance (before pity) |
| :--- | :--- | :--- |
| Endless Dark | unchanged (`getWarrantDropChance`) | unchanged |
| Final Maw | Charybdis boss depths (M-5, M-10, …) on clear | 30% |
| Final Maw | Non-boss harvest depths on clear | 5% |
| Eternal Light | Stage 5 and stage 9 clears (any Crown) | 22% |
| Eternal Light | Other stage clears (excluding L-10 Apex) | 6% |

- Pity (`stagesSinceWarrant`) is shared across pillars and adds +4.5% per dry stage, up to +27%.
- Maw and Light grants are end-of-run grants (a writ stamp on the EndModal), not physical drops: Maw harvests deliberately carry no gear clutter.
- **Verify first**: Maw stage configs also set `isEndlessDark: true` (`campaign.ts`). The implementer must confirm whether Endless Dark warrant drops already fire in the Maw today, and replace that with the table above.

### 8.2 Contract stages and bosses
- **Maw contracts** target a cleared **Charybdis depth** within the player's last 15 cleared depths (`maw-N`), so boss-based variants always have a real boss. Primary boss: Charybdis. Double Boss / Tri-Ace companions are drawn from the T2 Act bosses + Nyx; Charybdis is never doubled.
- **Light contracts** target a cleared stage 1–9 in the player's highest unlocked Crown. Primary boss: that stage's own finale boss if it's in the Bounty boss pool, otherwise the Endless Dark act-boss cycle. **Solarius and the L-10 Apex are never Bounty targets** (Signet economy stays untouched).
- Extend `getPrimaryBossKindForStage` and the eligible-stage list in the writ roller. Mutator eligibility must pass `npm run boss-audit` and `npm run trigger-audit` on Maw and Light arenas. Exclude any mutator/arena pair that fails, through `isIncompatibleMutatorPair`-style rules per pillar.

### 8.3 Scaling
`computeBountyScaling` currently keys off Endless Dark depth (frontier 41–90). Generalize it to take the **contract stage's area level** as `frontierLevel` (Endless Dark: depth → 41–90; Maw: `getMawAreaLevel`; Light: Crown/stage area level, 91–140). Keep the per-tier offense and defense deltas exactly as they are.
- Loot ceiling: `min(140, frontierLevel + tier chase)` everywhere. The `BOUNTY_MAX_*` constants become pillar-aware, with 140 as the hard ceiling.
- Enemy level ceiling scales with the pillar: frontier + tier delta, capped at the Light's 140 + 8.
- The Maw refit **Abyssal Warrant Overclock** keeps its iLvl/rarity bonus but must respect the 140 ceiling. Rework its copy to "Bounties roll higher" without promising caps the base system now reaches on its own.

### 8.4 Endgame strongbox extras (bridges the parallel-currency gap)
- **Maw contracts**: the strongbox adds **Abyssal Shards = 1.5× that depth's normal harvest yield**.
- **Light contracts**: the strongbox adds **Solar Seals = 1× that stage's normal clear yield**.
- Both are forfeited with the strongbox on failure, like everything else in it. This gives endgame players a reason to take Bounties that the separate currency tracks currently lack (`ENDGAME_WORKSHOP.md` gap 3).

### 8.5 Story and voice in the endgame
- Each faction gets 3 pillar-flavored `offer`/`accept` lines per pillar. The Underwriters grow nervous below the Maw ("We don't technically write policy this deep."). The Treasury claims the Spire's glass as "unassessed".
- Rook's tier-C and post-arc pools get 2 lines per pillar.
- If the Gilded Baron's Bazaar appears in a pillar, its warrant offer works there too; otherwise writs come only from drops.

**Decisions**
- **D8.1** Drop table as above. *Default: yes.*
- **D8.2** Solarius and Apex excluded from Bounties. *Default: yes.*
- **D8.4** Pillar currency in endgame strongboxes. *Default: yes.*

## 8b. Optional / later (not in the core prompts)
- **Mark Traits**: 1 of ~6 boss traits per Mark (*Escorted, Ironclad Prow, Vengeful (enrage at 30%), Slippery (Rook-style retreats), Gilded (extra crate), Bonded (twin-link to an elite)*) for +4 Standing and +1 bonus roll.
- **Escalating Sky-Contracts** (`ENDGAME_WORKSHOP.md` Idea 3) layered onto Case Files as a Post R5 "Express Route" chain.
- **Logbook integration**: when the Logbook ships, Forge Notes, faction dossiers and Rook's record mirror into it.

---

## 9. Implementation prompts

Each phase is one PR. Each prompt is self-contained: hand it to an agent as-is. All phases must follow `AGENTS.md` (verification: `npm run lint`, `npm test`, `npm run build`; plus `trigger-audit`, `mob-audit`, `boss-audit` and `balance` where noted). Every phase also updates `ROADMAP.md` / `BACKLOG.md` and adds a `docs/decisions/000N-*.md` record using `docs/decisions/TEMPLATE.md`.

Order: **0 → 1 → 2 → 3 → 4 → 5**. Phase 3 depends only on Phase 2's save fields; Phase 5's line-writing can start in parallel with Phases 3–4. Phase 4 (endgame Bounties) needs Phases 2–3. Phase 5 (Case Files) needs Phase 4, because the capstone is a Maw contract at M-5.

---

### Prompt — Phase 0: Arena alignment for Bounty mutators

> Implement **§0.1 Pincer Swarm** and **§0.2 High-Altitude retune** of `BOUNTY_FORGE_WORKSHOP.md`. Touch `src/game/waveModifiers.ts` (swarm handler `setupWave`/`pickSpawnEdge`, spec copy), `src/game/bounties.ts` (mutator copy), `src/game/engine.ts` (bounty swarm edge rotation for normal waves → opposite pairs), `src/game/engineState.ts` (`computeArenaBounds` high_altitude) and `src/game/engine/spawnDirector.ts` (standoff radius multiplier). Keep the `swarm` id.
> **Tests**: pincer bursts alternate axes and pair opposite edges; high-altitude bounds and zoom; standoff multiplier only in high_altitude.
> **Audits**: `npm run wave-audit`, `npm run trigger-audit`, `npm run mob-audit`.

---

### Prompt — Phase 1: Narrative foundation (no save-schema change)

> Implement **Phase 1** of `BOUNTY_FORGE_WORKSHOP.md` (read §2, §3, §4.2, §4.5 and §5.3's random-encounter section fully before starting; follow `story.md` §1 house style for every line).
>
> **Build:**
> 1. `src/game/factions.ts`: `FactionId`, a `FACTIONS` registry (id, name, issuer name, speaker profile incl. SVG crest portrait component key, accent hex, variant weights, specialty tool ids, 12 mark names, voice pools `offer/accept/clear/fail/rank_up` with 3–4 lines each), `getFactionForVariant(variant)` (legacy mapping per §3 "Absorbs"), `generateMarkName(factionId, primaryBossKind, rng)`.
> 2. Register Odile Fairweather, Aldous Thrimble and Vellum Pike as `RadioSpeakerId`s with SVG insignia crests (new `src/components/FactionCrest.tsx`) rendered where portraits render. Keep `portraitUrl` optional for future painted art.
> 3. On contract creation (still auto-stamped in this phase), set `factionId` via `getFactionForVariant` and `markName`. Add both as optional fields on `BountyContract`. They're optional, so no version bump is needed; `sanitizeBountyContracts` must accept and backfill them.
> 4. Replace `BOUNTY_VARIANT_LABELS[*].issuer` display with the faction issuer and crest on contract cards (`CampaignMap.tsx`, `DescentLaunchBar.tsx`, `BountySealIcon` tooltip), the HUD encounter strip (show the Mark name during the finale boss) and `EndModal` (faction `clear`/`fail` stamp with Mark name, e.g. "LOGGED: the *Prudent Margin* struck from the Underwriters' books.").
> 5. **Warrant Dossier**: a compact modal reusing `AirMailBriefingModal` styling with a WARRANT stamp, shown when a contract is created (warrant drop or Bazaar purchase) with crest, Mark name and 1–2 faction `accept` lines. Respect the briefings setting for these random dossiers.
> 6. **Rook Calloway**: rename the `bounty_rival` speaker to Rook. Rewrite `BOUNTY_RIVAL_LINES` into tiered pools (A: encounters 1–2, B: 3–5, C: 6+, plus a post-arc pool used later), all in-style (≤ 12 words in flight, ≤ 1 `!`, no "escrow/orb/loot"). Track encounter count via the existing `seenChatterIds` mechanism or a small counter **only if** it needs no save version bump; otherwise defer counting to Phase 2 and use pool A.
> 7. First warrant ever: a one-time dossier from Odile establishing "Winghound No. 7" (§2.2).
> 8. Append a "Salvage Claims" summary row to `story.md`'s realm table.
>
> **Tests**: faction mapping covers every `BountyVariant`; `generateMarkName` is deterministic with a seeded rng and covers every `BountyBossKind`; sanitizer backfills `factionId`/`markName` on legacy contracts; a lint-style unit test asserting no faction/rival line contains banned words (`escrow`, `orb`, `iLvl`, `rarity`, `mutator`, `farm`) or more than one `!`.
> **Out of scope**: Warrant Board, writs, standing, payouts, Forge changes.
> **Done when** all checks in `AGENTS.md` pass, the contract card/dossier/EndModal show the faction and Mark in a dev save (use the dev bounty tools), and the PR body includes screenshots of the dossier and contract card.

---

### Prompt — Phase 2: Warrant Board, Sealed Writs, payouts & Standing (save v5)

> Implement **Phase 2** of `BOUNTY_FORGE_WORKSHOP.md` (read §3.2, §4 entirely, and §7). Phase 1 (factions, Mark names, dossiers) is merged.
>
> **Build:**
> 1. **Save v5**: add `warrantBoard` and `forgeProgress` per §7, `factionId/markName/advertisedTools/caseStepId` on `BountyContract`, and `graft`/`infusion_core` in `CraftOrbInventory` (sanitizer → 0; tool effects come in Phase 3, so hide them from the Satchel until then). Bump `CAMPAIGN_SAVE_VERSION` to 5 with a forward migration in `CAMPAIGN_MIGRATIONS`. Add a migration test from a v4 fixture with active bounties and orbs.
> 2. **Sealed Writs** (§4.1): warrant drops, Bazaar warrant purchases and the free first warrant grant a writ (cap 5; overflow → Scrip + toast). Unsealing rolls 3 offers from 3 distinct factions using faction variant weights, the existing mutator eligibility rules and `getPrimaryBossKindForStage`; offers persist on the pending writ. Accept 1 → active contract (respect `getMaxActiveBounties`). Burn active contract → 25% writ-price refund.
> 3. **Advertised payouts** (§4.3): pick the advertised tool at offer time from the faction specialty list (Baron wildcard = any, fixed at offer time). On clear, grant it guaranteed, plus the existing bonus-roll odds drawn from the **faction pool** (specialties ×3 over §6.2 base weights). Combat tool drops into the strongbox use the faction pool too. Legacy contracts without `advertisedTools` keep today's rules. Update `resolveBountyClearSpoils` (keep it pure and seeded-testable) and the in-run drop path.
> 4. **Standing** (§3.2): award per the table on clear; ranks and thresholds as specified; rank-up toast plus a faction `rank_up` line. Implement R4 (2 advertised tools) and R5 signatures for Post (4 offers), Underwriters (Indemnity counter) and Treasury (Temper +5; implement as a flag Phase 3 reads). Baron R5 goes in Phase 3 with the Swap Table.
> 5. **Faction Counters** (§4.4): Post Re-route, Underwriters Appraisal, Treasury Requisition. (Baron's counter links to the Swap Table in Phase 3; show "Coming soon" disabled until then.)
> 6. **Warrant Board UI** (§4.6): pinboard panel from the Campaign Map with writs, offers (crest, issuer, Mark, stage, variant badge, mutator chip, advertised tool icons, Standing gain, dossier line), active contracts with Burn, Standing bars with next-rank perk, and a Case File progress placeholder. Move the dossier trigger (Phase 1) from contract creation to **accept**. Update the bounty tutorials (`bountyTutorialCompleted`, `bountyShopTutorialCompleted`) copy for writs.
> 7. **Rook counters**: track `rival.encounters/downed/escapedWithCrates` and drive Phase 1's tiered pools from them.
> 8. **Contested Claims** (§4.7): 15% contested offer, split card, choose a faction on accept, `slighted` and `winback` voice pools, win-back +1 advertised tool on that faction's next offer within 3 writs (persist the win-back marker in `warrantBoard`).
> 9. **Telemetry** (§4.8) through `src/game/telemetry.ts`, gated by `telemetryEnabled`.
>
> **Tests**: migration v4→v5; writ cap and overflow; unseal yields 3 distinct factions (4 at Post R5) and persists across reload; accept at cap blocked; burn refund; payout resolver guarantees advertised tools and uses faction-weighted pools (seeded distribution test within tolerance); Standing thresholds and R5 effects; Indemnity every 3rd Underwriters contract; contested rate (seeded), chosen faction rewarded, other unchanged, win-back applied once and expiring after 3 writs.
> **Audits**: `npm run balance` (report tools-per-clear before/after: target ~1.8 at R1–3, ~2.3 at R4+), `npm run trigger-audit`.
> **Out of scope**: new tool effects, Swap Table, Forge Notes, Case Files.

---

### Prompt — Phase 3: Forge v2 (Temper fix, Calibrator choice, Graft, Infusion, Swap Table, Notes, dynamic cap)

> Implement **Phase 3** of `BOUNTY_FORGE_WORKSHOP.md` (read §6 entirely and §7). Phases 1–2 are merged (save v5 already contains `forgeProgress.notesRecovered` and the `graft`/`infusion_core` inventory keys).
>
> **Build** (all crafting logic as pure functions in `src/game/craftOrbs.ts` with seeded rng parameters; UI in `ForgeWorkbench.tsx`. Take the chance to split it into `OrbPicker` / `TargetPicker` / `ForgePreview` per `BACKLOG.md`):
> 1. **Temper keeps affixes** (§6.1): rarity bumps preserve existing `bonusStats` and add only the newly granted affix slots (Brass→Ace: +1, or +2 at 38%; Ace→Warden: up to 3 total). Base stats rescale to the new rarity. Same for Power Cubes. Preview shows exactly which affixes persist.
> 2. **Calibrator**: 3 candidate sets + "keep current" choose-one UI; **Hold** (lock 1 affix, appears in all candidates) costs 2. Works on modules and cubes.
> 3. **Graft Torch** and **Infusion Core** per §6.1 rules (same-kind donors, value rescale at the 75th percentile of the target's affix range, no duplicate stats; Infusion keeps slots, rivets, punch and affixes). Both are destructive: two-step confirm, and the donor's Salvage Lock blocks use as a donor.
> 4. **Forge Notes** (§6.4): a drawer in the Forge tab with 5 pages (recovered/missing, Buster-voice text). Gate Graft (*Graftwork*), Infusion (*Infusion*), Rivet-Breaker reclaim (*Rivet Reclaim*: freed module returns to cargo) and chosen swaps (*Swap Ledger*). Locked tools still drop and show "Technique unknown: recover Buster's notes." Add a dev cheat to grant notes.
> 5. **Swap Table** (§6.3) in the Bazaar plus the Baron counter on the Warrant Board: random 3:1; chosen swaps at 4:1 / 8:1 with *Swap Ledger*, 3:1 / 6:1 at Baron R5. Player selects which tools to give; confirm shows consumption.
> 6. **UI rename** to "Forge Tools" in all player-facing copy (Satchel, toasts, EndModal, tutorials, Bazaar). Keep internal ids. Update `CraftOrbIcon.tsx` with icons for Graft Torch and Infusion Core in the same brass style.
> 7. **Dynamic cap** (§6.6): replace `MAX_CRAFTED_ITEM_LEVEL` uses with `getCraftItemLevelCap(save)` (max 140); Treasury R5 Temper +5.
> 8. Update `rollRandomCraftOrb` and faction pools to §6.2 weights.
> 9. **Masterwork** (§6.5): implement the pure functions, item fields, sanitizers, tooltip glyph and the Winghound Seal bench, gated on the `the_seal` Forge Note (dev cheat can grant it). Weapon Masterwork is a chosen base stat (damage / cadence / overcharge, §6.5). Run the balance gate and report the final stat values in the PR.
> 10. **Telemetry** (§6.7), gated by `telemetryEnabled`.
>
> **Tests**: Temper preserves affixes across every rarity step (modules and cubes); Calibrator candidates are distinct and Hold appears in all three; Graft rejects mismatched kinds and duplicates, and rescales values; Infusion preserves slots/rivets/punch/affix identity and respects the cap; Rivet Reclaim returns the module; Swap ratios per unlock state; cap function across pillar progress; Salvage Lock respected everywhere; Masterwork max-1, Sky Warden only, mythic-aspect excluded, Calibrator auto-holds it, Graft can't copy or overwrite it, survives Temper and Infusion, weapon Masterwork changes only the chosen base stat (cadence keeps `cooldownMult` in sync) and never `totalSlots`/`maxSlots`.
> **Audits**: `npm run balance` (confirm the Temper fix, Calibrator choice and Masterwork don't push S+ archetypes past current ceilings by more than the §6.5 gate; report deltas), `npm run trigger-audit`.
> **Out of scope**: Case Files (the Seal note is normally granted by the Phase 5 capstone).

---

### Prompt — Phase 4: Bounties across the Maw & Eternal Light

> Implement **Phase 4** of `BOUNTY_FORGE_WORKSHOP.md` (read §8 entirely, plus §4.1–4.3 for how writs, offers and payouts work). Phases 2 and 3 are merged. Phase 5 (Case Files) comes after this one and builds its capstone on this phase's Maw contract support.
>
> **Build:**
> 1. **Verify the current state first**: Maw stage configs set `isEndlessDark: true` (`src/game/campaign.ts`). Determine whether warrant drops already fire in Maw runs (`src/game/engine/lootSystem.ts`, `src/game/bounties.ts`), and document the finding in the PR.
> 2. **Warrant sources** (§8.1): end-of-run writ grants for Maw (Charybdis depths 30%, harvests 5%) and Eternal Light (stages 5 and 9 at 22%, others 6%, never L-10), with shared pity. Show a writ stamp on the EndModal.
> 3. **Contract stages** (§8.2): extend the writ roller's eligible-stage list and `getPrimaryBossKindForStage` for `maw-N` (Charybdis depths among the last 15 cleared) and Eternal Light stage ids (stages 1–9 of the highest unlocked Crown). Companion and rush pools exclude Charybdis duplicates, Solarius and the Apex. Add per-pillar mutator exclusions for any pair that fails the audits.
> 4. **Scaling** (§8.3): generalize `computeBountyScaling` to take the contract stage's area level; keep tier deltas; pillar-aware ceilings with 140 as the loot hard cap; make Abyssal Warrant Overclock respect it and update its copy.
> 5. **Strongbox extras** (§8.4): Abyssal Shards (1.5× depth harvest yield) on Maw contracts, Solar Seals (1× stage yield) on Light contracts, forfeited on failure, and shown on the offer card and the EndModal.
> 6. **Voice** (§8.5): pillar-flavored faction `offer`/`accept` lines (3 per faction per pillar) and Rook lines (2 per pillar), following the house style; extend the banned-words test to cover them.
> 7. Warrant Board shows each contract's pillar (badge + area level). Campaign Map and Maw/Spire panels (`FinalMawModal.tsx`, `EternalLightSpirePanel.tsx`) show stamped contracts on their stages.
>
> **Tests**: drop table and shared pity per pillar (seeded); eligible-stage resolution per pillar (never L-10 or Solarius); scaling per pillar honors tier deltas and the 140 ceiling; strongbox extras computed and forfeited correctly; legacy Endless Dark behavior unchanged (regression test against Phase 2 fixtures).
> **Audits**: `npm run boss-audit`, `npm run trigger-audit`, `npm run mob-audit`, and a full `npm run balance` (report Shards/Seals per hour with and without Bounties, and confirm Bounties add **15–25%** to either currency's hourly rate for an A-tier build, measured over mixed play at typical writ frequency; tune the 1.5× / 1× multipliers to land in that band).
> **Out of scope**: new mutators, Mark Traits, Rook's Tips (Phase 5).

---

### Prompt — Phase 5: Case Files, Rook's arc & Warrant No. 7

> Implement **Phase 5** of `BOUNTY_FORGE_WORKSHOP.md` (read §5 entirely, §2, §6.4–6.5, and `story.md` §1/§3 for voice). Phases 1–4 are merged (Phase 4 provides Maw contract stages, which the M-5 capstone needs).
>
> **Build:**
> 1. `src/game/caseFiles.ts`: `CaseFileSpec`/`CaseStepSpec` per §5.1 and the 4 faction files + "Calloway's Ante" + "Buster's Last Writ" per §5.2–5.4. **Write all dossier/debrief lines** to the house style (2–4 lines per beat; reveals as outlined; no UI jargon in character mouths).
> 2. Posting rules: a step appears on the Warrant Board as a free pending offer when the rank gate and previous step are met; `'frontier'` resolves at post time; authored steps ignore the attempt limit; authored dossiers show on launch (even with briefings off, once); clear awards first-clear tools, +25 Standing and, on step 3, the Forge Note.
> 3. **Rook arc** trigger (Baron step 2 cleared OR 5 encounters). Step 1 reuses `stalker_hunt` with Rook as the stalker. Step 2 uses boosted snatch aggression. Step 3 is the **Rook duel**: a 3-phase mini-boss built on the existing rival entity (decoy-crate dives → telegraphed strafing lanes → last-ante frenzy), with standard boss scoop windows and phase transitions. Afterwards switch rival lines to the post-arc pool.
> 4. **Capstone** (§5.4): unlocks after all five files; shown pinned and sealed on the board until the player has reached M-5. Authored boss_rush at `maw-5`: Nyx Form V → Charybdis (85% HP, no Taunt Tier), overcharged_munitions + player-chosen second mutator (1 of 3, using `pickCompatibleSecondaryMutator` rules). Reward: Forge Note *The Seal* (unlocks the Phase 3 Masterwork bench) + 1 Infusion Core.
> 4b. **Rook's Tips** (§5.3a) after the arc completes.
> 5. Warrant Board Case File panel: progress per file, completed reveals re-readable.
>
> **Tests**: posting and gating per rank and prerequisites; frontier resolution; attempt-limit exemption; rewards and Notes granted once; arc trigger either path; capstone sealed until M-5 is reached, then playable, and the Seal grant opens the Masterwork bench; Rook's Tips cadence (every 5th writ), 5-offer cap, never on authored or contested offers.
> **Audits**: `npm run boss-audit` (Rook duel: zero unavoidable overlaps), `npm run mob-audit`, `npm run trigger-audit`, `npm run balance`.
> **Done when** a dev save can play every authored step end to end (add a dev "jump to case step" cheat), and the PR body includes screenshots of one dossier per faction, the Forge Notes drawer and the duel.

---

## 10. Resolved questions (draft 3)

| # | Question | Resolution | Why |
| :---: | :--- | :--- | :--- |
| 1 | Faction names and faces | **Keep** Odile Fairweather (Post), Aldous Thrimble (Underwriters), Vellum Pike (Treasury) and Rook Calloway (rival). | Each name signals its voice at a glance (postal warmth, actuarial politeness, clerical chill, card-sharp charm), fits the 1930s pulp register and doesn't collide with existing cast. Renaming later is a find-and-replace in `factions.ts`. |
| 2 | Capstone placement | **M-5**, boss_rush **Nyx Form V → Charybdis** (§5.4). | Bounties now span the endgame, and the prerequisites land in the early endgame anyway. M-5 makes "serve at the bottom of the dark" literal, gives Nyx a final stand at the threshold she guards, and a sealed board pin teases the Maw for players who arrive early. Requires moving Case Files after endgame Bounties (Phase 5). |
| 3 | Rook after his arc | **Friendly competitor who tips** (§5.3a). | A full ally needs a wingman system the game doesn't have. Tips reuse the writ system, reward the arc and keep him in the player's life at almost no cost. |
| 4 | Tools per clear | **~1.8 at launch** (≈2.3 at faction R4); bonus roll reduced to 25–40% (§4.3). | §6 already multiplies each tool's value (keeping affixes, choosing rerolls, no dead tools), and endgame Bounties add more clears. It's easier to raise volume from telemetry than to claw back power once players have it. |
| 5 | Masterwork on weapons | **Choose one base stat** (+12% damage, +10% cadence or +0.15 overcharge), with **no slot changes** (§6.5). | Slot caps are a deliberate build axis: 9 standard and 10 as the Heavy Ten-Bore identity. A +1 slot would quietly devalue the specialized chassis. A chosen stat keeps the choice interesting without touching caps. |
| 6 | Endgame currency extras | **15–25%** added to hourly Shards/Seals for an A-tier build (Phase 4 audit target). | Bounties carry real risk (one attempt, everything forfeited on failure), so they should pay a premium; but the Refit Ledger and Keystone ranks are finite, and more than +25% would make Bounties mandatory for endgame progress. A band, rather than a single ceiling, gives the balance pass room. |

No open questions remain. New questions from implementation go in the relevant phase PR's decision record (`docs/decisions/`).
