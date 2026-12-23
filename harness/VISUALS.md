# Looks

How distinct everything looks, against one scale. The full per-asset register lives in [`DESIGN_BIBLE.md` §4.4 (*Living Asset Quality Register*)](../DESIGN_BIBLE.md#44-living-asset-quality-register-mandatory-honest-evaluation) and feline cat-readability scores (`1–10`) in [`DESIGN_BIBLE.md` §4.4](../DESIGN_BIBLE.md#enemy-cat-recognizability-scorecard-audited-2026-12-11--all-39-feline-enemyboss-sprites--7510) and [`ENEMY_ROSTER_AUDIT.md`](../ENEMY_ROSTER_AUDIT.md). This file tracks only the bar and what sits below it — never duplicate §4.4 row for row.

## Scale (mapped to `DESIGN_BIBLE.md` §4.4)

| Level | §4.4 Grade | Means | Example |
|---|---|---|---|
| **1** | `D` / `C` | A plain shape, stock glyph, or procedural placeholder. Color or text tells you what it is | Boss special procedural placeholders (`C+`) |
| **2** | `B` / `B+` | Crisp domain vector or articulated silhouette with its own color/motion. Reads cleanly, with clear polish headroom | Modifier/Relic/Craft Orb SVGs, combat VFX |
| **3** | `A-` / `A` | **The bar for marquee units & backdrops.** Unmistakable `70/30` critter silhouette (`>= 7.5/10`), 1930s gouache & ink, dedicated poses or stamps | Barnaby, Act 1–4 & Endgame 3-frame Boss Sheets |
| **4** | `A+` (signature) | A look people would draw from memory | None claimed yet |

**Expected:** Barnaby `3` · bosses `3` (`>= 7.5/10` cat-readability) · regular & T2 mobs `3` (`>= 7.5/10` cat-readability, 6 o'clock top-down) · portraits `3` · backdrops & Hangar stages `3` · boss signature specials `3` · core combat projectiles & UI icons `2–3` · VFX, hazards & audio `2`.

---

## Inventory (summary & gaps below expected)

Source of truth: [`DESIGN_BIBLE.md` §4.4](../DESIGN_BIBLE.md#44-living-asset-quality-register-mandatory-honest-evaluation) (last full pass `2026-12-12`).

| Thing | Level (§4.4) | What would lift it |
|---|---|---|
| **At or above bar** | | |
| Barnaby (`player_barnaby_sheet`) | `3` (`A`) | — |
| All 9 live bosses + 4/4 T2 Act Boss redraws | `3` (`A`) | `39/39` feline sprites `>= 7.5/10`; `boss_arachne`, `eldritch_ocular`, `t2_hell_gargoyle` sit at `7.5` (watch floor) |
| All 23 regular/swarm/celestial mobs + 12 T2 mobs | `3` (`A`) | See orientation gap below |
| Radio portraits (`10/10` painted) | `3` (`A`) | Zero green-screen combat cutouts remain |
| Act 1–4, Endless Dark Strata I–V, Maw & Eternal Light backdrops | `3` (`A`) | — |
| Hangar Workshop, Forge Anvil, Defense Cutaway & 4 Maw Chassis plates | `3` (`A`) | 5 base standard chassis share 3 weapon-class paintings |
| Core Combat Projectiles (`14` non-experimental) & UI Icons | `3` (`A-`) | 2× HiDPI dark-inked stamps shipped |
| **Below bar or flagged debt** | | |
| **Act 1–4 Boss Signature Specials** (Imperial Yarn-Ball, Crystal Silk-Trap Loom, Vulcan Meteor Slam, Crimson Lightning Hose) | **`1` (`C+`), below `3`** | Currently procedural Canvas 2D placeholders; tracked for hand-painted 1930s gouache rasters / flipbooks |
| **Upright portrait mob sprites** (`hell_warlock`, `void_tuxedo`) | **Orientation debt (`B+`)** | Deviate from strict top-down 6-o'clock contract ([`ENEMY_ROSTER_AUDIT.md` §3](../ENEMY_ROSTER_AUDIT.md#3-baseline-status--remaining-future-queue)) |
| **Experimental Ordnance Icons & Stamps** (`8` archetypes) | **`2` (`B+`)** | Still flat SVG fills & pre-stamp canvas art pending graduation to the 2× HiDPI dark-ink pass |
| **Defensive / Keystone Relic UI Icons** (`13`) | **`2` (`B`–`B+`)** | Bespoke vector emblems rather than painted raster plaques |
| **Legacy `#00FF00` JPEG chroma-key pipeline** | **Pipeline debt** | ~75 MB across legacy JPEGs causing startup CPU keying and thin-edge ringing ([`winghound-craft-audit`](../skills/winghound-craft-audit/SKILL.md) Pillar 2) |

**What it says:** Combat roster silhouettes, 3-frame animations, portraits, and backdrops are at the bar (`3` / `A`). The clearest visual gaps are the four Act 1–4 boss special-attack placeholders (`C+`), two upright mob sprites (`hell_warlock`, `void_tuxedo`), the 8 experimental ordnance icons/stamps, and the legacy JPEG chroma-key pipeline.
