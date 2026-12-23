# Vision

**Status:** living summary, December 2026 (baseline `v1.18.3`). Full pillars and rules live in [`DESIGN_BIBLE.md`](../DESIGN_BIBLE.md#1-core-design-pillars).

**The promise:** wire an ordered ordnance chain and defense bulkhead, weave through readable 360° feline bullet-hell to physically snatch earned loot, and push into deeper realms because each tier asks for sharper theorycrafting and cleaner flying.

**It should feel:**

- **Critters first, craft second.** Expressive 1930s gouache dogs and cats strapped into canvas wings and brass harnesses, never sterile jets or geometric ships.
- **Controlled game-breaking.** Wild ordnance cascades (ricochet-triggered arcs, forked lanes, Overcharge barrages) feel genuinely clever without deleting the screen or melting 60fps.
- **Physical and readable.** Incoming danger always wins visual contrast; Barnaby flies into fire to grab crates before their arcs expire; Hull, Armor, Evasion, and Shield soak chip hits cleanly.
- **Earned progression.** Tight drops (`~1–2`/stage) and real Act/endgame walls reward re-gearing and theorycrafting rather than charity pity drops.

**It is not:** PvP, a generic airplane shooter, a one-hit-kill purist shmup, a map-wide loot vacuum, or a telemetry spreadsheet in player-facing UI.

The five non-negotiable pillars live in [`DESIGN_BIBLE.md` §1](../DESIGN_BIBLE.md#1-core-design-pillars), and binding ordnance niche rules (`ORD-R1..R12`) in [ADR 0011](../docs/decisions/0011-ordnance-niche-rules-and-schematics.md).

---

## Dangers

Every scan checks whether these moved. "Signal" is what to look at.

| Danger | Signal | Today | Our answer |
|---|---|---|---|
| **Casual gear falls behind in deep Endless Dark** | `npm run pilot-audit -- --group casual` win rates at D-35..40; unspent Brass Scrip | **Open.** Casual modules stall at `iLvl 65–69` on `Lv 78` stages while holding ~31k unspent Scrip ([`BALANCE_HANDOFF.md`](../docs/plans/BALANCE_HANDOFF.md)) | `scrip-infusion-sink` (needs owner decision) |
| **Instant-delete builds vs. dead modules** | `npm run balance` & `npm run scenario-audit` (151 accepted baseline failures) | **Watch.** Payload Overload (ADR 0015) curbed extremes, but trigger/multicast median noise still masks real scenario regressions | `scenario-audit-trigger-scoring` |
| **Split-bullet / near-clone mob creep** | `npm run mob-audit -- --strict-uniqueness` & [`ENEMY_ROSTER_AUDIT.md`](../ENEMY_ROSTER_AUDIT.md) | **Held** overall (0 overlap pairs, 6/6 Acts Anti-Strafe PASS), but `spider_fang` and `void_maine_coon` sit at `C+` Attack Uniqueness on split-bullets | `split-bullet-mob-cleanup` |
| **Heavy Evasion grids starve on base Hull** | `defenseCompiler.ts` & `npm run balance` for `6+` EVA grids | **Open.** `4–5` EVA hybrids work, but heavy/pure Evasion remains spike-vulnerable ([`BACKLOG.md` §10](../BACKLOG.md#10-defense-bay--pillar-tuning)) | `evasion-heavy-grids` |
| **Twin Endgame Figure-8 loop unverified in play** | Human playtest of Maw ↔ Eternal Light Signet/Catalyst cadence | **Open.** Shipped and audited mathematically, never tuned from live human play ([`BACKLOG.md` §3](../BACKLOG.md#3-endgame-chase-systems)) | `twin-endgame-playtest`, [Play list](PLAYLIST.md) |
| **Writing sounds like an LLM, trapped in combat popups** | [`winghound-craft-audit`](../skills/winghound-craft-audit/SKILL.md) Pillar 3; `radioChatter.ts` | **Open.** Em-dash cadence, pun fatigue, and worldbuilding buried in mid-dodge radio boxes ([`BACKLOG.md` §11](../BACKLOG.md#11-narrative-story--voice-revamp-queued)) | `story-voice-revamp` |
| **Sim/audit drift from the real engine** | `simulateStage` in `scripts/playtest.ts` vs `headlessEngine.ts`; CI workflow | **Watch.** `pilot-audit` & `engine-trace` now drive the real engine, but `playtest.ts` still runs a hand-copied loop and CI skips audits | `engine-unification-r12`, `pilot-audit-bounties-ci` |
| **Scores drift away from human feel** | Recent sessions shipped without recorded human playtests | **Open.** Bounties v2, Forked Frames, Schematics, Eternal Light, and Maw have heavy sim coverage and thin human feedback | [Play list](PLAYLIST.md) |
| **Empty ceiling above Sky Warden** | `mythic` drop weight (`0`) & post-Crown-V pull | **Parked on purpose.** Legendary (`mythic`) tier tabled until bespoke mechanical twists are designed | `mythic-tier-rework` |

---

## Cadence map

What is new at each stage of Winghound. **A new Act, boss, module family, or endgame pillar says here where it lands.** An empty cell is a question, not automatically a fault.

| Stage | New to do | New to get | New to see | Pull to the next |
|---|---|---|---|---|
| **Start (1-1..1-2)** | Zero-pause first flight, physical crate grab, 2-card Hangar chain lesson | Auto-equipped `On Hit`, guaranteed `Flak Canister`, Energy Shield cube | Twilight Airspace, Barnaby's Hangar workshop | Wiring your first trigger chain |
| **Act 1 · Twilight Airspace (Lv 1–10)** | 360° squadrons, Calico Yarn-Snares, Sniper sightlines, Baron's Yarn-Ball | Core physical/fire/lightning ordnance, `3–7` slot frames | 1930s aviation cat armada, Baron von Whiskers | Act 1 Boss chase drop (`+5..+9 iLvl`) & Act 2 |
| **Act 2 · Crystal Caverns (Lv 11–20)** | Skitter lunges, Weaver slow-webs, Arachne's Silk-Trap Loom, Gilded Baron Bazaar | Brass Scrip economy, Bazaar deals, wider chains | Amethyst caverns, Arachne von Silk, Cracked Cargo Barge | Mid-game gear churn & Act 3 |
| **Act 3 · Molten Core (Lv 21–30)** | Enemy Armor Shells & shred, Tortie wall bank-shots, Ignis's Meteor Slam & fissures | Real gear-up wall (Act-matched iLvl weapons/cubes), Armor-break payoffs | Volcanic caldera, Ignis von Vulcan | Breaking the first true wall into Act 4 |
| **Act 4 · Ashen Sanctum (Lv 31–40)** | Blink-flank Imps, Gargoyle chain hooks, Blood-Sigil Warlocks, Purr-dition's Crimson Hose | Full campaign module pool, high-slot Ace-Grade frames | Gothic crimson sanctum, Lord Purr-dition | Unlocking **The Endless Dark** |
| **The Endless Dark (D-1..D-50, Lv 41–90)** | Calibration Lag, T2 Void-Touched Act Bosses (D-5..45), Deep Swarms (D-21+), Nyx Forms I–V, Vault King, Warrant Board / Factions / Case Files / Captain Rook | **Schematics** (Ice, Acid, Searchlight, Snare, Afterburner, Escort), **Sky Warden** tier, **Forked Frames**, **Forge v2** Craft Orbs & Masterwork | 5-stratum void reveal, Eclipse Obsidian & Kintsugi Gold T2 redraws, Nyx evolutions | Reaching D-50 to unlock **The Final Maw** |
| **The Final Maw (M-1..M-25+, Lv 91+)** | Brisk 2-wave Shard harvests, Charybdis every 5 floors, `M-11+` Maw events & Abyssal Bargains, `M-15+` cumulative mutations, `M-20+` Sunken Apex hijacks | Abyssal Shards, 4-Track Refit Ledger (`3×4`/`4×4` Bulkhead, Drop-Winch), **4 Specialized Chassis**, **Solar Signets** | Deep abyssal trench, Leviathan-Cat Charybdis, Refit Altar | Depth 10 Void Inversion + Celestial Compass → **The Eternal Light** |
| **The Eternal Light (L-1..L-10 × Crowns I–V, Lv 91–140)** | Non-splitting Celestials (Tripwires, Solar Shields, Halo-Mines), Arch-Seraph Solarius (Aspect I & Apex Crown of Dawn) | **1-Slot Keystone Relics** (13), Solar Seals Rank 1–5 Awakening & Imprints, **Maw Catalysts**, Crown-gated Maw unlocks, L-10 loot showers | Stained-glass solar cathedral, Arch-Seraph Solarius | Figure-8 loop between Crowns I–V and deeper Maw |
| **After Crown V / Deep Maw** | Deep `M-25+` / `M-35+` Bargains & Echo Leviathan (playtest tuning pending) | *Legendary (`mythic`) tier tabled* | *None yet* | *Thin once Refit Ledger & Crown V are finished* |

**What it says:** Acts 1–4 through Eternal Light Crown V form a dense, well-paced ladder with genuine new mechanics at every tier. The two real structural gaps are (1) casual gear falling behind mid-Endless Dark (D-35..40) despite banked Scrip, and (2) what pulls a player onward after Crown V / deep Maw while the Legendary (`mythic`) tier remains tabled.
