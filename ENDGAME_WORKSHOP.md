# Winghound — Endgame Activities & Chase Systems Workshop

> **Baseline**: `v1.16.0` (*The Final Maw* + *The Eternal Light* Twin Endgame)  
> **Companion Docs**: `DESIGN_BIBLE.md` · `ROADMAP.md` · `BACKLOG.md`  
> **Purpose**: Living design workshop for future post-`v1.16.0` endgame activities, chase-item pillars, and cross-system currency sinks. Every candidate is evaluated against Winghound's core pillars (combinatory theorycrafting, physical risk-reward, 60fps readability, and intentional progression walls).

---

## 1. Current Endgame Landscape & Open Gaps

### What Is Already Shipped (`v1.16.0`)
- **The Endless Dark (`D-1..D-50`, Area Lv 41–90)**: 5-wave sorties, Tier-2 Void-Touched Act Bosses, 5-Form Arch-Baroness Nyx, Brass Scrip Bazaar sink, Sealed Bounty Warrants (1-attempt locked loadout + Escrow + 7 mutators), Sky Warden tier, and 6 Rare Craft Orbs.
- **The Final Maw (`M-1+`, Area Lv 91+)**: Brisk 2-wave Abyssal Shard harvests with solo apex boss **Leviathan-Cat Charybdis** every 5th depth, 4-track permanent **Abyssal Refit Ledger** (`3×4` / `4×4` Defense Bulkhead, Drop-Winch), and 4 Specialized Weapon Chassis.
- **The Eternal Light (`L-1..L-10` × Solar Crowns `I–V`, Area Lv 91–140)**: 10-stage Radiant Spire with 3 non-splitting Celestial mobs, solo pinnacle boss **Arch-Seraph Solarius**, **1-Slot Keystone Relics** (13 Keystones), and **Solar Seals** Rank 1–5 Awakening + lockable Celestial Imprints.

### Gaps Worth Solving Next
1. **Single-Target Boss Skew at Apex**: Both Charybdis and Solarius are solo 0-add bosses, pushing endgame loadouts strongly toward single-target burst over Swarm/AoE/Chain/Broadhead builds.
2. **One-Stage Sortie Cadence**: Every endgame sortie is currently a single self-contained stage; there is no multi-stage endurance, attrition, or push-your-luck escalation loop.
3. **Parallel Currencies**: **Abyssal Shards** (Maw) and **Solar Seals** (Eternal Light) operate on separate tracks without a unifying endgame convergence sink once the Refit Ledger and preferred Keystone Relic reach max rank.
4. **Endgame `iLvl` Churn vs. Dream-Chassis Attachment (`DESIGN_BIBLE.md` §11.3)**: Players who craft or roll a beloved 9–10 slot chassis with ideal locked slots currently lack an expensive pinnacle infusion sink to carry that frame to `iLvl 140`.
5. **Tabled `mythic` (Mechanical Legendary) Tier (`BACKLOG.md` §3)**: Still at `0%` natural drop weight pending bespoke mechanical twists on Legendary modifiers and signature firing mechanics on Legendary chassis.

---

## 2. Candidate Endgame Activities

### Idea 1 — The Grand Armada Gauntlet *(Pinnacle Boss Rush)*
- **Core Loop**: A token-gated, zero-filler multi-boss ladder reusing the Direct Boss Sandbox engine infrastructure (e.g., 4 T2 Act Bosses → Arch-Baroness Nyx Form V → Leviathan-Cat Charybdis → Arch-Seraph Solarius).
- **Distinct Skill & Build Test**: Tests **sustained single-target DPS + long-fight defensive endurance** across radically different dodge grammars (sweep beams, silk looms, notched ring-gates, prism pylons) without Hangar swaps mid-run.
- **Risk/Reward Twist — Inter-Boss Field Refits**: Between kills, Barnaby recovers only partial Hull/ES (e.g., `35%` Hull) and chooses **1 of 3 Field Refits** carrying explicit trade-offs:
  - *Overbore Rifling*: `+22%` Weapon Damage, but next boss fires `+12%` faster.
  - *Emergency Patch Plate*: Restore `75%` Hull & recharge ES, but reduce final Gauntlet reward tier by 1 step.
  - *Double-Or-Nothing Banner*: Next boss spawns with an Armored Shell (`+35%` HP) for `+1` guaranteed Pinnacle Drop at completion.
- **Reward Niche**: Natural home for **Mechanical Legendary (`mythic`) Weapon Chassis** and **Chassis Infusion Tokens** (raising an existing beloved chassis toward `iLvl 140`).
- **Extension Seams**: Reuses `engine.ts` Direct Boss Sandbox, `bossAudit` patterns, and `Escrow` payout flow.
- **Guardrails**: Must prevent infinite ES stalling between phases (timed inter-boss refit modal, not idle arena waiting) and preserve strict boss phase transitions & scoop windows.

---

### Idea 2 — Airspace Siege *(Timed Swarm & Overcharge Endurance)*
- **Core Loop**: A 90–120 second continuous escalating survival sortie inside a dedicated Siege airspace — zero solo boss finale. Waves pour in from staggered flanks: **Void Kitten-Mites**, **Eclipse Locusts**, **Bastion British Shorthairs** (directional frontal shields), **Choir-Hawk Ragdolls** (tripwire lattices), and periodic **Gilded Baron** supply barges that drop mid-siege repair/orb caches if cracked in time.
- **Distinct Skill & Build Test**: Gives pure **Swarm / AoE / Pierce / Bounce / Chain / Broadhead** builds their own dedicated endgame throne where **kills-per-second, screen control, and Overcharge Compression** determine the final Siege Grade (`Bronze → Silver → Gold → Ace Sovereign`).
- **Risk/Reward Twist — Escalation Threat Dial**: Every 20 seconds, an optional **Signal Flare** spawns in the arena; flying through it accelerates the next wave tier early for `+35%` Siege Score & drop luck at the cost of overlapping formations.
- **Reward Niche**: High-volume **Craft Orbs**, **Solar Seals**, and **Mechanical Legendary (`mythic`) Modifiers**.
- **Extension Seams**: Reuses Deep Endless Dark swarm proc-rate guardrails (`0.30×` proc coeff, `0.08s` swarm ICD), `360° Swarm` edge chevrons, and Overcharge Compression (`2,000` bullet pool / `140` spawns/frame).
- **Guardrails**: Enforce strict 60fps entity caps (`<= 32` active enemies, unified pack-clear loot roll at Siege end rather than mid-wave crate floods) so Overcharge cascades stay silky smooth.

---

### Idea 3 — Escalating Sky-Contracts *(Push-Your-Luck Mini-Expedition)*
- **Core Loop**: Evolves Endless Dark Bounties into a **3-to-5-stage continuous contract chain** with a single locked loadout and growing **Escrow Pot**.
- **Distinct Skill & Build Test**: Tests **all-rounder resilience** and **player threat assessment** — knowing which mutator combinations your specific build can survive (e.g., Evasion vs. Flak, Armor vs. Swarm, Pierce vs. Ironclad).
- **Risk/Reward Twist — Stack & Cash Out (PoE Ultimatum / Trialmaster Loop)**:
  - Before each stage, choose **1 of 2 Mutator Cards** (e.g., *Crosswind Hold + Volatile Elites* vs. *Ironclad Plating + Ace Squadron*) that **permanently stack** onto the rest of the expedition.
  - After every clear, inspect the accumulated Escrow Pot and choose **Cash Out & Return to Hangar** OR **Double Down** into the next stage (higher `iLvl` ceiling, bonus Orb roll, elevated Sky Warden / Mythic odds).
  - Failing or retreating forfeits the entire Escrow Pot.
- **Reward Niche**: Target-farmable high-`iLvl` **Sky Warden**, **Keystone Relic**, and **Craft Orb** jackpots where players explicitly dial their own risk/reward ceiling.
- **Extension Seams**: Directly extends `bounties.ts` mutator registry, `commitBountyEscrow`, and `Warrant` Brass Scrip sink.
- **Guardrails**: Mutator pairings must disallow unreadable/unfair overlaps (e.g., never stack two conflicting arena-wide fog/hazard overlays; cap total active mutators at 4).

---

### Idea 4 — Eclipse & Dawn Convergence *(Cross-Pillar Pinnacle Keys)*
- **Core Loop**: Unlocked after clearing both **The Final Maw `M-15`** and **The Eternal Light `Crown III`**. Pilots craft a single-use **Convergence Key** in the Forge by spending **both Abyssal Shards + Solar Seals**, opening a bespoke remixed **Convergence Arena**.
- **Distinct Skill & Build Test**: Tests true **end-to-end mastery** of both Twin Endgame pillars inside hybrid hazard choreography — e.g., **Charybdis Lantern Notched Ring-Gates** overlapping with **Solarius Prism Relay Pylons**, or a two-stage **Eclipse & Dawn Apex Duo** encounter.
- **Risk/Reward Twist — Dual-Pillar Key Modifiers**: Spending extra Shards/Seals when forging the Key optionally imbues it with **Apex Resonance** (`+25%` Boss HP & tighter safe gaps for guaranteed Pinnacle chase rewards).
- **Reward Niche**: Unifying late-game sink for maxed Abyssal Shards + Solar Seals, awarding **Chassis Infusion Cores**, **Keystone Relic Perfection Seals** (re-rolling/upgrading both Imprint slots), and exclusive **Mechanical Legendary (`mythic`)** drops.
- **Extension Seams**: Reuses Maw Refit + Eternal Light Forge UI, `hazardsSystem.ts` notched rings + prism relays, and `bossAudit` safe-spot verification.
- **Guardrails**: Hybrid hazard timings must be strictly phase-staggered so a Prism Relay beam never seals the only breach notch of a Lantern Ring-Gate (`boss-audit` zero-unavoidable-overlap check).

---

### Idea 5 — The Proving Grounds *(Fixed-Kit Theorycraft Puzzles)*
- **Core Loop**: Weekly/curated or seeded challenge sorties that ignore the player's personal stash. Barnaby enters a temporary **Proving Hangar** containing a fixed Weapon Chassis, ~12 curated Ordnance Modules (including wild experimental combos), ~10 Power Cubes, and 1 Keystone Relic, and must assemble a winning loadout to beat a specific mutated encounter.
- **Distinct Skill & Build Test**: Pure **Hangar compiler mastery + piloting skill** with zero gear-grind advantage. Great onboarding showcase for underused archetypes (*Sawtooth + On-Bounce*, *Wingtip Pods*, *Retro-Link Coupler*, *Clockwork Escort*, *Pure Evasion*).
- **Risk/Reward Twist — Par Challenge Badges**: Optional secondary medals (*"Clear without taking Hull damage"*, *"Clear using ≤ 6 weapon sockets"*, *"Clear under 65s"*).
- **Reward Niche**: Zero power-creep — awards **Brass Scrip**, **Craft Orb Satchels**, and permanent **Pilot Logbook Medals** without creating a mandatory daily chore.
- **Extension Seams**: Reuses zero-save-mutation transient kit flow already built for the Direct Boss Sandbox (`useWinghoundEngine.ts`) + Hangar modal.
- **Guardrails**: Every curated seed must be verified clearable by the headless 60Hz `human_avg` simulator before publishing.

---

## 3. Companion Chase Systems That Pair With These Activities

### A. Mechanical Legendaries (`mythic` Tier Rework — `BACKLOG.md` §3)
Rather than raw numerical inflation, `mythic` drops carry **one bespoke mechanical twist**:
- **Legendary Modifiers**: e.g., *Overbore Heavy Shot* (crushing hits leave a 1.5s armor fracture), *Twin-Echo Multicast* (every 3rd cast fires a staggered ripple volley), *Prismatic Chain* (arcs bounce back to the primary target at `45%` if no neighbor exists).
- **Legendary Weapon Chassis**: Signature airframe mechanics beyond the 4 Maw specialized frames (e.g., *Vent-Cooled Rotary* that vents heat into a radial flak burst every 12 shots, or *Mirror-Wing Frame* that duplicates the final slot at `40%` power).

### B. Pinnacle Chassis Infusion (`DESIGN_BIBLE.md` §11.3)
- Allows sacrificing a higher-`iLvl` weapon chassis + **Infusion Core** (earned from Boss Rush / Convergence) in the Forge to raise an older beloved chassis's `itemLevel` while keeping its exact slot count, locked slots, and Socket Punch intact.
- Preserves early/mid-campaign item churn (locked behind `Area Lv 91+` endgame) while rescuing dream 9–10 slot frames in deep Eternal Light Crowns.

---

## 4. Recommended Prototyping Sequence

| Priority | Initiative | Why First? |
| :---: | :--- | :--- |
| **1** | **Airspace Siege** *(or **Grand Armada Gauntlet**)* | Fills the clearest gameplay gap immediately (Swarm endgame throne vs. zero-filler Boss Rush) while reusing 90%+ of existing engine primitives. |
| **2** | **Mechanical Legendaries (`mythic`) + Chassis Infusion** | Gives any new endgame activity a genuinely thrilling, non-redundant loot identity without inflating slot caps or defense caps. |
| **3** | **Escalating Sky-Contracts** | Deepens the existing Bounty Warrant + Brass Scrip loop with push-your-luck agency. |
| **4** | **Eclipse & Dawn Convergence** | Natural capstone once players have maxed Maw Refits and climbed Eternal Light Crowns. |
| **5** | **The Proving Grounds** | High-craft evergreen replayability mode once the experimental & legendary module pool settles. |
