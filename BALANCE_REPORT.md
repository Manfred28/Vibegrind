# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **16795ms** · Evaluated **49165** builds + **10,000** 5-wave loot sorties directly through the production compilers.

## Benchmark Enemy Level & HP Calibration
- **Stage 1-1 Tabby Scout (Lv 1)**: 62 HP
- **Stage 1-1 Calico Bomber (Lv 1)**: 118 HP
- **Swarm Pack Model (Lv 1)**: 5 enemies @ 87 avg HP
- **Stage 1-4 Boss — Baron von Whiskers (Lv 10)**: 3796 HP (**Single-Target** benchmark)
- **Stage 2-4 Boss — Dreadnought / Matriarch Tier (Lv 20)**: 8807 HP
- **Stage 5-4 Boss — Endgame Tier (Lv 50)**: 102011 HP

## 1. Automated Regression Invariants

| Status | Invariant | Details |
| --- | --- | --- |
| PASS | Parent -90% penalty inherits across Depth 0 → 1 → 2 | D0=0.1x (2 dmg), D1=0.098x (2 dmg), D2=0.2206x (4 dmg) |
| PASS | Parent multicast penalty (Twin 0.86×) inherits into On-Hit child | D0=0.86x (14 dmg), D1=0.8428x (20 dmg, expected 20) |
| PASS | Weapon chassis baseStats.damageMult (1.24×) does not double-compound | D0=20 (exp 20), D1=17 (exp 17), D2=12 (exp 12) |
| PASS | Trailing modifiers/triggers never wrap and add 0 cooldown overhead | Clean=16 dmg @ 0.19s vs Trailing=16 dmg @ 0.19s (unused: 1,2,3) |
| PASS | 1,000-sample weapon fuzzer: contiguous leading locks (0..k), never penultimate/last, +3/+4 iLvl bonus | 1,000 / 1,000 dropped weapons valid |
| PASS | Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers) | Blocks=1, P1=1x (16 dmg), P2=2x (20 dmg), Matches [P1+Trig+Multi+P2]=true |
| PASS | Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast | Blocks=1, Primary=2x Flak Canister, UnusedSlots=1 |
| PASS | Defense hard caps strictly < 100% & Tabled Boss Relics drop rate = 0% | MaxArm=90% (cap 90%), MaxEva=85% (cap 85%), BossRelic=0% (tabled) |
| PASS | PoE Evasion Entropy converges cleanly with zero unlucky hit streaks | Target=75.0% -> Observed=75.00%, MaxConsecutiveHits=1 |
| PASS | Activated Cube Synergies beat High-Output Plain (+25%+, A/S tier) & Plain beats Unactivated (+20%+) | Unact(0/9)=951 (B) < Plain(9H-O)=1293 (A) < Active(9/9)=1697 (A) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=8.3 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |
| PASS | Item Level vs Rarity monotonicity: +9 iLvl (Campaign Lv 1–40) & +15 iLvl (Endless Dark Lv 41–90) > +1 Rarity across all 64 archetypes | 2720/2720 deterministic comparisons strictly monotonic (iLvl 1–84) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 13/13 Relics verified level-agnostic & Legendary |
| PASS | 10× Act/Tier Level ↔ iLvl coupling: W1–5=Lv 1–10, W6–10=Lv 11–20, W21–25=Lv 41–50 | Waves 1–25 verified (W1=Lv1, W5=Lv10, W6=Lv11, W10=Lv20, W25=Lv50) · 135/135 drops matched tier iLvl |
| PASS | 10,000-stage Campaign Loot Economy: ~1.8–2.4 drops/stage, 0% tabled Legendaries & 0% tabled Relics | Mob=2.57% (0 Leg), Elite=11.1% (0 Leg), Finale=1.09 (73.8% Ace, 0% Leg, 0% Relic), Total/Stage=1.93 |
| PASS | 10× Gear-Up Curve (2.32× HP / 1.58× Dmg / 1.37× iLvl per 10 Lv): iLvl 1 falls off by Act 3 while geared builds hold | Lv1 Tabby=0.45s, iLvl1 vs Lv21 Tabby=2.4s (Geared Lv27=0.19s), iLvl1 vs Lv41 Tabby=15.8s, Naked Lv30/50 Heavy=0.88/0.46 hits, Lv20 Boss=10.5s, Lv50 Boss=16.4s (Mitigated=16.2 hits) |
| PASS | All 11 Projectile Archetypes carry distinct signature mechanics & zone radius caps hold | RVT, FLK, FLR, ARC, SAW, NAP(92->96px), GLV(+25%), MNE(58px), VTX(58->60px), MRT(3 slag, +26% Scorch), SOL(+18% Sunder, 2 wisps) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=126/SW=337 (Swarm Clear), Nova+HVY+NAP ST=66/SW=277 vs 2×HVY+RVT ST=147 & 2×HVY+SAW ST=113 |
| PASS | Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag | Solo NAP=0.912s (1.10/s), Rapid+NAP=0.666s, Multi[ARC/NAP]=0.15s/0.882s (Fast=0.723s, Slow=1.026s), Trig[RVT→ARC vs RVT→NAP]=0.205s vs 0.44s |
| PASS | Smooth Weapon Slot Ladder: L1–10=3s, L15+=4s+, L25–30=5s, L45–50=7s, L61+ Standard=9s, Ten-Bore=10s, Pocket=5s | L10=3-3s, L15=4-4s, L22=4-5s, L25=5-5s, L45=7-7s, L65 Std max=9s (cap 9), TenBore=10s, Pocket=5s |
| PASS | Deadeye Lens + On-Crit synergy: 0% crit parent gains nothing; Deadeye+Rivet→Crit spikes cleanly | Arc(0%crit)→CRT→SAW=55 vs Bare Arc=83 · Deadeye+RVT→CRT→SAW=178 vs Deadeye+RVT=122 |
| PASS | Sniper Choke tightens Triple Fan Boss DPS (+15%+) without collapsing 6-Way Nova ring | Tri+RVT=115 -> Choke+Tri+RVT=164 ST DPS · Choke+Nova pattern=ring |
| PASS | Heavy Drift slows rounds, extends lifetime, and strictly obeys Napalm 115px cap | Speed 498->115, Life 0.88s->3.18s, Zone 115px (<=115px) |
| PASS | Splitting Fork spikes Swarm clear & Magneto-Snare/Sky-Mine caps hold (6 vortices / 18 mines) | Fork+RVT SW=263 vs Bare=96 · Nova+VTX ST=64/SW=195 · Caps=6/18 |
| PASS | On-Expire trigger amplifies Sky-Mine & Glaive payoffs while enforcing heavy trigger cast-time drag | MNE→EXP→FLK SW=220 vs Bare MNE=135 · GLV→EXP→ARC 0.496s vs NAP 0.731s |
| PASS | Outlier Rebalance: Choked Tri-Fan beats 6-Way Nova on Boss ST & buffed On-Hit rivals Fuse | Choke+Tri+SAW=143 > Nova+HVY+SAW=75 · RVT→HIT→SAW=148 vs RVT→FUSE→SAW=63 |
| PASS | Area-Level Defense Decay: 50% Lv1 Armor & Evasion smoothly drop across Area Lv 1→41 | EVA 410: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% · ARM 120: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% |
| PASS | Unified iLvl Slot Bands Across All Chassis Archetypes (L22=4–5s, L42=6–7s) with distinct frame DPS | All frames: L22=4-5s, L42=6-7s · 4s Bulldog ST=1046 vs 4s Sopwith ST=926 |
| PASS | Endless Drop Density Normalization (W6+ throttled, W1–5 intact) & +15% Enemy Bullet Speed | Density[W1=1, W4=1, W6=0.56, W7=0.494, W12=0.37] · EndlessDiminish[1→0.44→0.14] · BulletSpd=1.15× |
| PASS | Strict Weapon iLvl Cap (<= monsterLevel) & Max-1 Wave Event per Stage (Act 1 clean, Act 2+ ~42%) | WeaponCapViolations=0/500 · Act1Events=0 · MaxEvents/Stage=1 · Act2–4 Stage Event Rate=39.9% |
| PASS | Canonical Act Sky Event Unlocks (Act 1 clean, Act 2+ & Endless Dark Gilded Baron-only) & 5-Wave/Event LOOT_FLOOD | A1=[] · A2–5=[treasure_cat] · Flood(3w:5c=true, 5ev=false, 6ev=true | 5wDark:5c=false, 6c=true) |
| PASS | Act 3 Signature Kit: Magma Mortar + Thermal Overpressure combo & Obsidian Core Mantle (+18% ARM/Hull) | Mortar SW=545 -> Thermal+MRT→EXP→NAP SW=2132 · OVP Burn +70%→+114% · Mantle ARM 396→467, Hull 193→228 |
| PASS | Act 3 Molten Core Biome (Lv 21–30, Boss Ignis) & Combo-Gated Act 1→4 Unlock Ladder | Act 3=molten_core (Lv 21–30, Boss=boss_ignis) · Unlocks A1=8 → A2=18 → A3=29 → A4=37/37 campaign (+14 schematics) |
| PASS | Act 4 Signature Kit: Soul-Shard Lance + On-Bounce (cap 2) & Crimson Soul-Shard (Hull→ES +20% rate) | SAW ST=557 → RIC+SAW→BNC→EYE+SOL ST=1990 · 0-bounce RVT→BNC=637 <= Bare=770 · SoulShard Hull 100→85, ES 184→217 (13 relics) |
| PASS | Act 4 Ashen Sanctum (Lv 31–40, Boss Purr-dition) & Act 5+ 4-Biome Cycle (Mk.2) | A4=ashen_sanctum(Lv31–40,boss_purrdition) · Cycle: A5=twilight_airspace → A6=cinder_caverns → A7=molten_core → A8=ashen_sanctum |
| PASS | v1.7.0 Overhaul: Additive +Dmg% × Mult Penalties, Stackable Homing Cap, Diminishing Vortex, Loot Weights & Act Evaluator | HVY+HVY+2×=1.686× (exp 1.686×) · Homing=17°/34° · VTX=58→89px · AvgDrop W7.8%/M66.8%/C25.5% · Starter A1(C 0.66×)→A3(D 0.1×) |
| PASS | Zero-Dead-Slot Preset & Benchmark Integrity Audit (Act 1–6 Kits, Curated & Progression Builds) | 29/29 presets & benchmarks verified (0 unused slots, 0 warnings, 0 no-op triggers, 100% Act-unlocked & active cube synergies) |
| PASS | Targeted Drop Bias Focus, Act 2 Spider Lunge Buff & Stage 1-1 Tutorial Combo | ProjBias M88%/C8% (76% atk mods) · ModBias M88%/C8% (92% support) · DefBias C67% · SpiderLunge=40dmg · TutCombo=1blk/1trig |
| PASS | Intra-Act iLvl Variance & Boss Chase: higher stages lean higher, A1 Boss chase lands 15–19, weapons <= areaLevel | Act 3 Avg Module iLvl: 3-1=21.86 → 3-2=23.97 → 3-3=27.32 → 3-4=29.23 · A1 Boss Chase=181/400 in [15..19] (OOB=0) · WpnViolations=0 |
| PASS | ES-Unarmored Fix, Weapon+Projectile Drought, Stage Grading, Heavy Drift & Tortie/Gilded Tuning | ES0Arm=40/60hull vs ES2000Arm=40/20hull · WpnDrought=true · ProjDrought=true · A3-1(11.3s)<A3-4(24.1s) · DriftSpd=0.45/+75ms · GildedHP=520 |
| PASS | Rarity-First Power Curve (iLvl15 Ace > iLvl25 White), Shotgun Flak Range Tiers & Stage 1-2 Defense Pair | iLvl15Ace=2.27× > iLvl25Std=1.94× < iLvl25Brass=2.41× · Ranges: Flak=285px < Arc=634px < Rivet=1073px < Lance=1160px · Stage1-2PairSynergies=2/2 |
| PASS | Sawtooth Rebalance, Piercing Tip -4% Trade-off, On-Bounce Buff & Act 5+ Parity/Boss Cycling | SAW=17dmg/0.58×/P1/B2/1.75s · PRC=0.96× · BNC=0.94× · 4-4→5-1 HP: Imp(1971)<Tabby(2166), Purr(66047)<Baron5-1(69982)<Baron5-4(102011) · 5-2 Target=2834 (A) |
| PASS | v1.7.2 Ricochet Identity, Outlier Trims, Homing Buff, Stage-Scaled Kits & DPS_MODEL_DRIFT Flag | SAW_ramp=0.34 · BNC=0.94× · KIL=2.68× · SOL_wisp=0.3× · HOM=+10%Spd/+8%Crit · Kit4-1(Lv31/6c)→4-4(Lv40/7c) · DriftFlag=true |
| PASS | v1.8.0 Gilded Baron Bazaar Economy, Exponential Scrip Curve, Shelf Integrity, Act Escalation & 1-Weapon/Stage Cap | A1→A2=51%, A1→A4=13% · BuyPower[A2=25%, A3=25%, A4=25%] · HoarderA4=41% · WpnSlot=47% (viol=0) · Specials=76/500 · BaronActRate=95% (A1=0) · 2ndWpnCapViol=0 |
| FAIL | v1.9.x The Endless Dark (D-1..D-50): 5 Waves, Lv 5 T2 Void Bosses, 1.52×/10Lv HP, B-Tier Preset Parity & Void Roster | NyxHP Lv50=106059→Lv90=566138 · 5Waves=true · Lv5T2Boss=true · DS(L1=0.8716→L45=0.8959→L80=0.9047) · Dark±2OOB=0/0 · T2Fixed15-50=true · DevKits=false[D1:B(1.3×),D15:B(1.3×),D30:A(1.47×),D40:A(1.35×),D50:A(1.41×)] |
| PASS | Chance-Based Enemy Armor (Act 3 Regulars -> Dark), Ironclad Bounty, Piercing Shred, Thermal Overpressure & Ricochet Scaling | Act1-2=0/1200 · Act3Reg=24% (Spec=0/1200) · Act4Boss=34% · DarkElite=56% · IroncladBounty=300/300 (Cat=0) · PRC(shred 75%→234%, break 5.91s vs 7.55s) · RIC(life 1.06×→1.18×) · OVP(Flare +103% ST, Napalm +130% SW) |
| PASS | Sawtooth + Ricochet + On-Bounce Cascade Stress Test & Buffed Outlier Payoffs | SAW+RIC+BNC 5s(2466 ST / 6348 SW vs Peer 3475/4356) · 8sCascade=20654 ST (29/s) · 8sMax=23493 ST (71/s) · CritEng=3639 vs Exp=3239 · FireSW=9121 · VtxST=3208 · ForkSW=5561>HVY=2867 |
| PASS | v1.11.0+ Balance Pass: Sub-1.0× Multicast Ceiling, Choke Trim, Flak+Pierce Swarm & Decoupled Bounty HP/Atk Scaling | DS(0.86→0.9092) · TF(0.7→0.7688) · 3×+2×=0.6826× · CHK(1.6727×)<HVY(2.1533×) · FLK+PRC SW=1.61× · Bounty@D25(HP D:43/B:63/A:67/S:70/S+:80 · Atk B:63/S+:69, cap:105/96) |
| PASS | v1.12.0 Session 9 Itemization Rework: Chassis Scaling, 4-Axis DR, Calibration Lag & Pulse Relay/AoE Procs | Wpn+10/+20=+14.0%/+29.2% · Lock(+3/+4) · Stack(2+2=3,3+2=4) · Depth(1.266→1.0634→0.8102) · NoDblDip=true · Lag(A4=1,G=1,ED=0.55) · PulseNap=1899>Bare=1128 |
| PASS | v1.15.0 Session 12A Final Maw: Specialized Chassis Beam-Search Parity (iLvl 90), Max-1 Socket Punch, 4×4 Defense Caps & Shard Economy | Std9=181822(VTX → PLS→ → HVY → CHK → 3× → GLV → CRT→ → HVY → MGM) | Pocket5=159301(0.88×) · Thermal9=256336(1.41×) · Blast9=202733(1.12× ST/1.23× SW) · TenBore10=254980(1.40×) | Punch1/1=true | 4×4EHP=28628(3×3=4217, ARM=84%, EVA=51%) | Shards(M1=14,M10=53,M20=235) |
| PASS | Cross-Modifier Barrel Saturation (4th+ Mod), UI Telemetry & Multi-Stage Chain Ceiling | 3ModSatCount=0 · 6ModSat=[#4:80%,#5:65%,#6:50%] · Direct7=13671 vs Chain7=16769 (1.23×) · PulseCap(D1=3,D2=2) |
| PASS | v1.16.0 Session 12B Eternal Light: 1-Slot Keystone Relics (13), Radiant Spire (Lv 91–140), Solar Seals & Cap Safety | Relics=13 (Slots=1, PreDrop=0) · Spire(Lv91→140, WpnCap=9) · Seals(C1L10=190→C5L10=988) · Rank4Imprints=2/Lock=true · R5Caps(ARM=89%, EVA=74%) · Guidance=true |
| PASS | Campaign Act 1–4 Unlocks + Endless Dark Schematic Arsenal (Bolas cut) & Cryo/Volt/Corrosive Synergies | Acts=[8,18,29,37,37] (Total=51, Schematics=14) · WTP(ceil=0.9033, ST=1645 vs 2x=1589) · Cryo(ST=739/SW=1258) · Volt(ST=1465/SW=5030) · Corr(ST=1917/SW=2030) |
| PASS | Endless Dark Schematics: 3–4.5 clears per schematic, prices rise with depth, unowned never drop | Clears=[3.50–3.50] · D-5=6650 → D-45=106405 Scrip · Gate=true |
| PASS | Experimental Mythics (4 Unique Mods · Prism Conduit · 3 Apex Weapons), Maw Bounty Escalation & Zero-Currency Boss Gates | Mods4=true · Prism(0base/+60%Adj/Limit1/ARM=89%/EVA=76%) · Weapons3=true · Orbs=true · BountyEsc(iLvl 96→140, Warden +10%→+50%) · FreeEternalLight=true |
| PASS | Warrant Board v2 Payout Volume (Tools per Bounty Clear, analytic encounter model) | Legacy=1.21 · v2 R1–3=1.79 (target ~1.8) · v2 R4+ (2 advertised)=2.79 |
| PASS | Endgame Bounties: Tools per Clear by Pillar (encounter model re-checked per pillar) | dark=1.79 · maw=1.74 · light=1.81 |
| PASS | Endgame Bounties: Abyssal Shards/hour with vs without Bounties (A-tier, band 15–25%) | without=21090/h · with=25601/h · +21.4% · writs/run=2.10 · +2933 Shards/contract (×2.75 jackpot; spec 1.5× → -5.2%) |
| PASS | Endgame Bounties: Solar Seals/hour with vs without Bounties (A-tier, band 15–25%) | without=8747/h · with=10542/h · +20.5% · writs/run=0.207 · +1873 Seals/contract (×10 stage Seals; spec 1× → -12.2%) |
| PASS | Endgame Bounties: Pillar Scaling Ceilings (loot ≤140, enemies ≤148, tier deltas kept) | Light140 S+ overclock: loot 140–140 (chase 140), enemy 148/148 · Maw M-15 A-tier: enemy 107, loot ≤110 |

## 2. Automated Balance Alerts

- **Alert**: 23 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: CST → KIL→ → 6× → FRK → RAY → KIL→ → 6× → WSP (553/s).
- **Alert**: Low outlier alert (RE-EVALUATE): "Flak Canister" appeared in 0/120 top ST & Swarm builds.
- **Alert**: Low outlier alert (RE-EVALUATE): "Incendiary Flare" appeared in only 2/120 top builds (2/60 ST, 0/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "Arc Spark" appeared in 0/120 top ST & Swarm builds.
- **Alert**: Low outlier alert (RE-EVALUATE): "Ball Lightning" appeared in only 1/120 top builds (0/60 ST, 1/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Spatial utility note: "Sawtooth Disc" appeared in 0/120 static top builds (hard to measure: Bounce-cascade specialist verified in Section 13 (RIC + SAW → BNC→ beats 5s non-bounce peers by +52% Swarm & cascades to 179k ST / 717k SW)).
- **Alert**: Low outlier alert (RE-EVALUATE): "Napalm Canister" appeared in only 1/120 top builds (0/60 ST, 1/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "Soul-Shard Lance" appeared in only 2/120 top builds (2/60 ST, 0/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Spatial utility note: "Homing Seeker" appeared in 0/120 static top builds (hard to measure: Spatial retargeting & off-axis tracking uptime after pierce/bounce).
- **Alert**: Low outlier alert (RE-EVALUATE): "Piercing Tip" appeared in 0/120 top ST & Swarm builds.
- **Alert**: Spatial utility note: "Ricochet Rim" appeared in 2/120 static top builds (hard to measure: Wall-bank arena geometry, multi-lane rebounds & gentle lifetime reach).
- **Alert**: Dominant staple alert: "Splitting Fork" appears in 0/60 top ST and 56/60 top Swarm builds.
- **Alert**: Low outlier alert (RE-EVALUATE): "On Hit" appeared in only 3/120 top builds (3/60 ST, 0/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "On Expire" appeared in only 2/120 top builds (2/60 ST, 0/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Spatial utility note: "On Bounce" appeared in 0/120 static top builds (hard to measure: Bank-shot trigger placement & arena wall proximity variance).
- **Alert**: Dominant staple alert: "Carbon-Arc Searchlight" appears in 10/60 top ST and 55/60 top Swarm builds.
- **Alert**: Low outlier alert (RE-EVALUATE): "Clockwork Escort" appeared in 0/120 top ST & Swarm builds.
- **Alert**: Low outlier alert (RE-EVALUATE): "Propwash Chaff Wave" appeared in only 1/120 top builds (0/60 ST, 1/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "Hoarfrost Needle" appeared in 0/120 top ST & Swarm builds.
- **Alert**: Low outlier alert (RE-EVALUATE): "Glacial Pincers" appeared in 0/120 top ST & Swarm builds.
- **Alert**: Low outlier alert (RE-EVALUATE): "Vitriol Ampoule" appeared in only 3/120 top builds (3/60 ST, 0/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "Corkscrew Rifling" appeared in only 2/120 top builds (1/60 ST, 1/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "Thermite Jacket" appeared in only 3/120 top builds (2/60 ST, 1/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "Concussive Rivet" appeared in only 2/120 top builds (1/60 ST, 1/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "Rime Primer" appeared in only 2/120 top builds (1/60 ST, 1/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "On Shatter" appeared in 0/120 top ST & Swarm builds.
- **Alert**: Low outlier alert (RE-EVALUATE): "Vitriol Coating" appeared in only 1/120 top builds (0/60 ST, 1/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "Alkahest Catalyst" appeared in only 2/120 top builds (1/60 ST, 1/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "Wingtip Pods" appeared in only 3/120 top builds (2/60 ST, 1/60 Swarm) — below 4/120 viability threshold.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **137** (A) | **196** (B) | 27.7s | 9/s | 46/65 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **133** (A) | **273** (A) | 28.5s | 5/s | 44/91 | Balanced |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **65** (C) | **339** (S) | 58.4s | 4/s | 22/113 | Swarm Clear |
| Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial) | **148** (A) | **386** (S) | 25.6s | 2/s | 49/129 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **63** (C) | **63** (D) | 60.3s | 3/s | 21/21 | Boss / Single |
| Mid 4s (iLvl 25) · Homing + Tri-Fan + Arc | **627** (S+) | **1541** (S+) | 6.1s | 12/s | 157/385 | Balanced |
| Mid 5s (iLvl 45) · Heavy + Rivet → On-Hit → Twin + Flak | **2763** (S+) | **4473** (S+) | 1.4s | 9/s | 553/895 | Boss / Single |
| Mid 5s (iLvl 45) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **1653** (S+) | **7802** (S+) | 2.3s | 5/s | 331/1560 | Swarm Clear |
| Mid 5s (iLvl 45) · Pierce + Sawtooth → On-Kill → Nova + Flare | **608** (S+) | **22287** (S+) | 6.2s | 46/s | 122/4457 | Swarm Clear |
| Endgame 8s Boss (iLvl 65) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **11615** (S+) | **22916** (S+) | 0.3s | 9/s | 1452/2865 | Balanced |
| Endgame 8s Swarm (iLvl 65) · Rapid + Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **3114** (S+) | **274332** (S+) | 1.2s | 131/s | 389/34292 | Swarm Clear |
| Mid 4s (iLvl 25) · Deadeye + Rivet → On-Crit → Sawtooth (Crit Sniper) | **871** (S+) | **1076** (S) | 4.4s | 6/s | 218/269 | Boss / Single |
| Mid 4s (iLvl 25) · Choke + Tri-Fan + Gyro-Glaive (Return Cut) | **1004** (S+) | **2038** (S+) | 3.8s | 6/s | 251/510 | Balanced |
| Mid 5s (iLvl 45) · Drift + Magneto-Snare → On-Expire → Twin + Sky-Mine | **2800** (S+) | **5593** (S+) | 1.4s | 4/s | 560/1119 | Balanced |
| Endgame 8s Stress (iLvl 65) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **5189** (S+) | **58621** (S+) | 0.7s | 316/s | 649/7328 | Swarm Clear |
| Act 4 Signature 6s (iLvl 37) · Deadeye + Sawtooth → On-Bounce → Twin + Soul-Shard Lance | **2691** (S+) | **5438** (S+) | 1.4s | 11/s | 449/906 | Balanced |
| Pinnacle 10s Boss (iLvl 65) · Deadeye + Choke + Tri + Rivet → Crit → Heavy + Twin + Glaive → Expire → Saw | **67046** (S+) | **114269** (S+) | 0.1s | 39/s | 6705/11427 | Boss / Single |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 40898 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → CNV → WSP | **235** (S) | **175** (B) | 16.2s | 20/s | 78/58 | Boss / Single |
| 2 | 6× → CHK → WSP | **230** (S) | **174** (B) | 16.5s | 19/s | 77/58 | Boss / Single |
| 3 | 6× → SPN → WSP | **226** (S) | **172** (B) | 16.8s | 20/s | 75/57 | Boss / Single |
| 4 | 6× → RIM → WSP | **226** (S) | **178** (B) | 16.8s | 20/s | 75/59 | Boss / Single |
| 5 | VTX → PLS→ → MNE | **218** (S) | **389** (S) | 17.4s | 7/s | 73/130 | Balanced |
| 6 | 6× → RIC → WSP | **216** (S) | **190** (B) | 17.6s | 19/s | 72/63 | Boss / Single |
| 7 | ALK → RPD → VTR | **215** (S) | **371** (S) | 17.7s | 7/s | 72/124 | Balanced |
| 8 | VTX → PLS→ → MGM | **214** (S) | **350** (S) | 17.7s | 7/s | 71/117 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | FRK → 3× → RAY | **151** (A) | **809** (S+) | 25.1s | 6/s | 50/270 | Swarm Clear |
| 2 | FRK → 2× → RAY | **142** (A) | **761** (S+) | 26.7s | 5/s | 47/254 | Swarm Clear |
| 3 | 6× → FRK → RAY | **77** (C) | **720** (S+) | 49.3s | 11/s | 26/240 | Swarm Clear |
| 4 | RPD → FRK → RAY | **147** (A) | **668** (S+) | 25.8s | 4/s | 49/223 | Swarm Clear |
| 5 | AFB → FRK → RAY | **143** (A) | **653** (S+) | 26.5s | 3/s | 48/218 | Swarm Clear |
| 6 | CRT → FRK → RAY | **138** (A) | **626** (S+) | 27.5s | 2/s | 46/209 | Swarm Clear |
| 7 | HVY → FRK → RAY | **136** (A) | **621** (S+) | 27.9s | 2/s | 45/207 | Swarm Clear |
| 8 | CHK → FRK → RAY | **135** (A) | **613** (S+) | 28.1s | 2/s | 45/204 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 6× → BAL | **10** (D) | **114** (C) | 379.6s | 10/s | 3/38 | Swarm Clear |
| 2 | 6× → 3× → BAL | **14** (D) | **158** (B) | 271.1s | 8/s | 5/53 | Swarm Clear |
| 3 | 6× → PRC → NAP | **16** (D) | **222** (A) | 237.3s | 6/s | 5/74 | Swarm Clear |
| 4 | 6× → WTP → BAL | **18** (D) | **205** (B) | 210.9s | 7/s | 6/68 | Swarm Clear |
| 5 | 6× → 6× → CST | **19** (D) | **139** (C) | 199.8s | 18/s | 6/46 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 45 · 4510 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CRT → RPD → CHK → 3× → RVT | **8429** (S+) | **8146** (S+) | 0.5s | 24/s | 1686/1629 | Boss / Single |
| 2 | CRT → RPD → CHK → 2× → RVT | **8399** (S+) | **8117** (S+) | 0.5s | 20/s | 1680/1623 | Boss / Single |
| 3 | AFB → RPD → CHK → 2× → RVT | **8172** (S+) | **7897** (S+) | 0.5s | 22/s | 1634/1579 | Boss / Single |
| 4 | VTX → PLS→ → DRF → 3× → SRN | **8024** (S+) | **17623** (S+) | 0.5s | 23/s | 1605/3525 | Balanced |
| 5 | AFB → RPD → CHK → 3× → RVT | **8019** (S+) | **7750** (S+) | 0.5s | 26/s | 1604/1550 | Boss / Single |
| 6 | CRT → RPD → CHK → 3× → RAY | **7975** (S+) | **6025** (S+) | 0.5s | 14/s | 1595/1205 | Boss / Single |
| 7 | VTX → PLS→ → HVY → 3× → RAY | **7919** (S+) | **15510** (S+) | 0.5s | 24/s | 1584/3102 | Balanced |
| 8 | CHK → OVP → THM → 3× → RAY | **7893** (S+) | **8677** (S+) | 0.5s | 9/s | 1579/1735 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CST → KIL→ → 6× → FRK → RAY | **388** (S) | **113826** (S+) | 9.8s | 46/s | 78/22765 | Swarm Clear |
| 2 | CST → KIL→ → FRK → 3× → RAY | **399** (S) | **108740** (S+) | 9.5s | 26/s | 80/21748 | Swarm Clear |
| 3 | GLV → KIL→ → 6× → FRK → RAY | **551** (S+) | **105202** (S+) | 6.9s | 44/s | 110/21040 | Swarm Clear |
| 4 | GLV → KIL→ → FRK → 3× → RAY | **566** (S+) | **99809** (S+) | 6.7s | 24/s | 113/19962 | Swarm Clear |
| 5 | CST → KIL→ → DRF → FRK → RAY | **400** (S) | **95744** (S+) | 9.5s | 11/s | 80/19149 | Swarm Clear |
| 6 | CST → KIL→ → CHK → FRK → RAY | **415** (S) | **94984** (S+) | 9.1s | 11/s | 83/18997 | Swarm Clear |
| 7 | CST → KIL→ → CRT → FRK → RAY | **414** (S) | **93142** (S+) | 9.2s | 11/s | 83/18628 | Swarm Clear |
| 8 | CST → KIL→ → HVY → FRK → RAY | **408** (S) | **92355** (S+) | 9.3s | 11/s | 82/18471 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 65 · 3740 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | VTX → PLS→ → CHK → 3× → GLV → CRT→ → HVY → MGM | **79462** (S+) | **253338** (S+) | 0s | 53/s | 9933/31667 | Swarm Clear |
| 2 | VTX → PLS→ → CHK → 3× → GLV → CRT→ → DRF → MGM | **78973** (S+) | **292809** (S+) | 0s | 53/s | 9872/36601 | Swarm Clear |
| 3 | VTX → PLS→ → CHK → 3× → GLV → CRT→ → CHK → MGM | **77046** (S+) | **237352** (S+) | 0s | 53/s | 9631/29669 | Swarm Clear |
| 4 | VTX → PLS→ → CHK → 3× → GLV → PLS→ → HVY → MNE | **76398** (S+) | **170622** (S+) | 0s | 59/s | 9550/21328 | Balanced |
| 5 | VTX → PLS→ → CHK → 3× → GLV → PLS→ → DRF → MNE | **75927** (S+) | **224695** (S+) | 0s | 58/s | 9491/28087 | Balanced |
| 6 | VTX → PLS→ → CHK → 3× → GLV → PLS→ → CHK → MNE | **75207** (S+) | **167889** (S+) | 0.1s | 59/s | 9401/20986 | Balanced |
| 7 | VTX → PLS→ → CHK → 3× → GLV → PLS→ → HVY → MGM | **74995** (S+) | **149353** (S+) | 0.1s | 58/s | 9374/18669 | Balanced |
| 8 | VTX → PLS→ → CHK → 3× → GLV → HIT→ → HVY → MGM | **74971** (S+) | **237286** (S+) | 0.1s | 87/s | 9371/29661 | Swarm Clear |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CST → KIL→ → FRK → RAY → KIL→ → 6× → FRK → RAY | **938** (A) | **2242742** (S+) | 4s | 102/s | 117/280343 | Swarm Clear |
| 2 | CST → KIL→ → FRK → 3× → RAY → KIL→ → FRK → RAY | **919** (A) | **2192260** (S+) | 4.1s | 68/s | 115/274033 | Swarm Clear |
| 3 | CST → KIL→ → FRK → RAY → KIL→ → FRK → 3× → RAY | **945** (A) | **2100668** (S+) | 4s | 57/s | 118/262584 | Swarm Clear |
| 4 | GLV → KIL→ → FRK → RAY → KIL→ → 6× → FRK → RAY | **1334** (S) | **2068765** (S+) | 2.8s | 97/s | 167/258596 | Swarm Clear |
| 5 | GLV → KIL→ → FRK → 3× → RAY → KIL→ → FRK → RAY | **1308** (S) | **2032932** (S+) | 2.9s | 65/s | 164/254117 | Swarm Clear |
| 6 | CST → KIL→ → FRK → 3× → RAY → KIL→ → DRF → MNE | **890** (A) | **2018177** (S+) | 4.3s | 66/s | 111/252272 | Swarm Clear |
| 7 | CST → KIL→ → FRK → RAY → KIL→ → DRF → FRK → RAY | **945** (A) | **2010940** (S+) | 4s | 25/s | 118/251368 | Swarm Clear |
| 8 | CST → KIL→ → FRK → RAY → KIL→ → DRF → STC → MNE | **929** (A) | **2001646** (S+) | 4.1s | 25/s | 116/250206 | Swarm Clear |

## 7. Module Viability & Outlier Audit (Appearances in Top-60 ST / Top-60 Swarm)

> Outlier policy: Any module appearing in **`<= 3/120`** combined top builds is automatically flagged for re-evaluation unless explicitly documented as **Spatial / Hard-to-Measure** (geometry/tracking utility whose live value exceeds static DPS math). Modules at **`>= 48/60`** in either bracket are flagged as Dominant Staples.

| Module | Kind | Top-60 ST | Top-60 Swarm | Combined | Audit Status |
| --- | --- | ---: | ---: | ---: | --- |
| Rivet Bolt (`RVT`) | projectile | 11/60 | 0/60 | 11/120 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 0/60 | 0/60 | 0/120 | **OUTLIER: Unused (Re-Evaluate!)** |
| Incendiary Flare (`FLR`) | projectile | 2/60 | 0/60 | 2/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Arc Spark (`ARC`) | projectile | 0/60 | 0/60 | 0/120 | **OUTLIER: Unused (Re-Evaluate!)** |
| Ball Lightning (`BAL`) | projectile | 0/60 | 1/60 | 1/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Sawtooth Disc (`SAW`) | projectile | 0/60 | 0/60 | 0/120 | Spatial / Hard-to-Measure (Bounce-cascade specialist verified in Section 13 (RIC + SAW → BNC→ beats 5s non-bounce peers by +52% Swarm & cascades to 179k ST / 717k SW)) |
| Napalm Canister (`NAP`) | projectile | 0/60 | 1/60 | 1/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Gyro-Glaive (`GLV`) | projectile | 20/60 | 14/60 | 34/120 | Healthy |
| Clockwork Sky-Mine (`MNE`) | projectile | 8/60 | 9/60 | 17/120 | Healthy |
| Magneto-Snare (`VTX`) | projectile | 31/60 | 0/60 | 31/120 | Boss Specialist |
| Magma Mortar (`MGM`) | projectile | 11/60 | 2/60 | 13/120 | Boss Specialist |
| Soul-Shard Lance (`SOL`) | projectile | 2/60 | 0/60 | 2/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Heavy Shot (`HVY`) | modifier | 13/60 | 4/60 | 17/120 | Boss Specialist |
| Homing Seeker (`HOM`) | modifier | 0/60 | 0/60 | 0/120 | Spatial / Hard-to-Measure (Spatial retargeting & off-axis tracking uptime after pierce/bounce) |
| Piercing Tip (`PRC`) | modifier | 0/60 | 0/60 | 0/120 | **OUTLIER: Unused (Re-Evaluate!)** |
| Ricochet Rim (`RIC`) | modifier | 1/60 | 1/60 | 2/120 | Spatial / Hard-to-Measure (Wall-bank arena geometry, multi-lane rebounds & gentle lifetime reach) |
| Rapid Fire (`RPD`) | modifier | 15/60 | 1/60 | 16/120 | Boss Specialist |
| Deadeye Lens (`CRT`) | modifier | 8/60 | 3/60 | 11/120 | Boss Specialist |
| Sniper Choke (`CHK`) | modifier | 34/60 | 4/60 | 38/120 | Boss Specialist |
| Heavy Drift (`DRF`) | modifier | 8/60 | 13/60 | 21/120 | Swarm Specialist |
| Splitting Fork (`FRK`) | modifier | 0/60 | 56/60 | 56/120 | **Dominant Staple** |
| Thermal Overpressure (`OVP`) | modifier | 3/60 | 2/60 | 5/120 | Healthy |
| Double Shot (`2×`) | multicast | 3/60 | 2/60 | 5/120 | Healthy |
| Triple Fan (`3×`) | multicast | 33/60 | 13/60 | 46/120 | Boss Specialist |
| 6-Way Nova (`6×`) | multicast | 8/60 | 12/60 | 20/120 | Healthy |
| On Hit (`HIT→`) | trigger | 3/60 | 0/60 | 3/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| On Kill (`KIL→`) | trigger | 0/60 | 41/60 | 41/120 | Swarm Specialist |
| Pulse Relay (`PLS→`) | trigger | 33/60 | 0/60 | 33/120 | Boss Specialist |
| On Crit (`CRT→`) | trigger | 10/60 | 0/60 | 10/120 | Boss Specialist |
| On Expire (`EXP→`) | trigger | 2/60 | 0/60 | 2/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| On Bounce (`BNC→`) | trigger | 0/60 | 0/60 | 0/120 | Spatial / Hard-to-Measure (Bank-shot trigger placement & arena wall proximity variance) |
| Carbon-Arc Searchlight (`RAY`) | projectile | 10/60 | 55/60 | 65/120 | **Dominant Staple** |
| Clockwork Escort (`ORB`) | projectile | 0/60 | 0/60 | 0/120 | **OUTLIER: Unused (Re-Evaluate!)** |
| Dive-Siren Shell (`SRN`) | projectile | 5/60 | 0/60 | 5/120 | Boss Specialist |
| Propwash Chaff Wave (`CHF`) | projectile | 0/60 | 1/60 | 1/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Hoarfrost Needle (`ICE`) | projectile | 0/60 | 0/60 | 0/120 | **OUTLIER: Unused (Re-Evaluate!)** |
| Cryo-Spire Beacon (`SPR`) | projectile | 2/60 | 2/60 | 4/120 | Healthy |
| Glacial Pincers (`PNC`) | projectile | 0/60 | 0/60 | 0/120 | **OUTLIER: Unused (Re-Evaluate!)** |
| Vitriol Ampoule (`VTR`) | projectile | 3/60 | 0/60 | 3/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Caustic Bellows (`CST`) | projectile | 0/60 | 22/60 | 22/120 | Swarm Specialist |
| Blight-Wasp Swarm (`WSP`) | projectile | 10/60 | 0/60 | 10/120 | Boss Specialist |
| Corkscrew Rifling (`SPN`) | modifier | 1/60 | 1/60 | 2/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Delayed Afterburner (`AFB`) | modifier | 6/60 | 1/60 | 7/120 | Boss Specialist |
| Thermite Jacket (`THM`) | modifier | 2/60 | 1/60 | 3/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Concussive Rivet (`CNV`) | modifier | 1/60 | 1/60 | 2/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Conductive Coil (`STC`) | modifier | 0/60 | 7/60 | 7/120 | Swarm Specialist |
| Rime Primer (`RIM`) | modifier | 1/60 | 1/60 | 2/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| On Shatter (`SHT→`) | trigger | 0/60 | 0/60 | 0/120 | **OUTLIER: Unused (Re-Evaluate!)** |
| Vitriol Coating (`VIT`) | modifier | 0/60 | 1/60 | 1/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Alkahest Catalyst (`ALK`) | modifier | 1/60 | 1/60 | 2/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Wingtip Pods (`WTP`) | multicast | 2/60 | 1/60 | 3/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |

## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)

> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Act 3 Lv 25 Swarm salvos (60 dmg / 1289 acc) and Act 3 Lv 30 Boss Heavy salvos (113 dmg / 1319 acc).

| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zero-Start Baseline (0 Cubes · 0 Relics) | 100+0 | 0% / 0% | **100** (D) | **100** (D) | **100** (D) | 99 | 0/0 Syn · 0 Plain | Baseline |
| Unactivated 9-Cube Synergy Grid (Ace iLvl 25 · 0/9 Active) | 292+144 | 53% / 34% | **1198** (A) | **841** (B) | **1004** (A) | 461 | 0/9 Syn · 0 Plain | Balanced Defense |
| High-Output Plain Grid (9 Ace Plain iLvl 25 · 0 Relics) | 220+180 | 68% / 40% | **1440** (A) | **935** (A) | **1160** (A) | 438 | 0/0 Syn · 9 Plain | Balanced Defense |
| Activated Hybrid Synergy Grid (9 Ace iLvl 25 · 9/9 Active) | 404+315 | 64% / 33% | **2250** (A) | **1490** (A) | **1831** (A) | 753 | 9/9 Syn · 0 Plain | Balanced Defense |
| Synergy Master Tri-Core (9 Ace iLvl 25 · TriCore + Aegis + Baffle) | 443+443 | 74% / 43% | **3741** (S) | **2344** (S) | **2961** (S) | 933 | 9/9 Syn · 0 Plain | Balanced Defense |
| Pure Armor Ironclad (9 Ace ARM iLvl 25 · Bulwark + Baffle + Scarf) | 146+0 | 88% / 0% | **1314** (A) | **500** (C) | **811** (B) | 290 | 9/9 Syn · 0 Plain | Swarm Tank |
| Evasion Ghostwing (6 EVA / 3 SHD Ace iLvl 25 · Ghostwing + Dynamo + Scarf) | 100+154 | 0% / 70% | **966** (B) | **920** (A) | **943** (B) | 253 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Pure Shield Dynamo (9 Ace SHD iLvl 25 · Dynamo + Aegis + Siphon) | 100+1183 | 0% / 0% | **2386** (A) | **2386** (S) | **2386** (S) | 1282 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Hull Dreadnought (6 HUL / 3 ARM Ace iLvl 25 · Rivets + Baffle + Scarf) | 1415+0 | 77% / 0% | **7872** (S+) | **3594** (S+) | **5319** (S+) | 1523 | 9/9 Syn · 0 Plain | Swarm Tank |
| Endgame Legendary Synergy (9 Mythic iLvl 65 · TriCore + Aegis + Baffle) | 940+1125 | 85% / 66% | **24470** (S+) | **12981** (S+) | **17823** (S+) | 2000 | 9/9 Syn · 0 Plain | Swarm Tank |

## 9. 10× Item Level vs. Rarity Power Ladder (Milestones iLvl 1–70)

> Scaling rule: **+2.8% compounding per iLvl (~+32% per 10-level Act)** vs. **~24% per Rarity step** (Standard 1.00× / Brass-Forged 1.24× / Ace-Grade 1.54× / Sky Warden 1.66× / Legendary 1.82×). Every `iLvl (L+1)` strictly beats `iLvl L`, `iLvl 15 Ace` decisively beats `iLvl 25 Standard` (+17%), and every `iLvl (L+9)` (+28.2%) strictly beats `+1 Rarity` (+24%). Relics remain timeless (excluded from iLvl).

| Item Level | Standard (1.00×) | Brass-Forged (1.24×) | Ace-Grade (1.54×) | Legendary (1.92×) |
| --- | --- | --- | --- | --- |
| iLvl 1 | **1.00×** (16 dmg · 85 ARM) | **1.24×** (19.8 dmg · 105 ARM) | **1.54×** (24.6 dmg · 131 ARM) | **1.66×** (26.6 dmg · 141 ARM) | **1.82×** (29.1 dmg · 155 ARM) |
| iLvl 5 | **1.12×** (17.9 dmg · 95 ARM) | **1.38×** (22.2 dmg · 118 ARM) | **1.72×** (27.5 dmg · 146 ARM) | **1.85×** (29.7 dmg · 158 ARM) | **2.03×** (32.5 dmg · 173 ARM) |
| iLvl 10 | **1.28×** (20.5 dmg · 109 ARM) | **1.59×** (25.4 dmg · 135 ARM) | **1.97×** (31.6 dmg · 168 ARM) | **2.13×** (34.1 dmg · 181 ARM) | **2.33×** (37.3 dmg · 198 ARM) |
| iLvl 15 | **1.47×** (23.6 dmg · 125 ARM) | **1.83×** (29.2 dmg · 155 ARM) | **2.27×** (36.3 dmg · 193 ARM) | **2.44×** (39.1 dmg · 208 ARM) | **2.68×** (42.9 dmg · 228 ARM) |
| iLvl 20 | **1.69×** (27 dmg · 144 ARM) | **2.10×** (33.5 dmg · 178 ARM) | **2.60×** (41.6 dmg · 221 ARM) | **2.81×** (44.9 dmg · 238 ARM) | **3.08×** (49.2 dmg · 261 ARM) |
| iLvl 30 | **2.23×** (35.6 dmg · 189 ARM) | **2.76×** (44.2 dmg · 235 ARM) | **3.43×** (54.9 dmg · 292 ARM) | **3.70×** (59.2 dmg · 314 ARM) | **4.05×** (64.9 dmg · 345 ARM) |
| iLvl 40 | **2.94×** (47 dmg · 250 ARM) | **3.64×** (58.2 dmg · 309 ARM) | **4.52×** (72.3 dmg · 384 ARM) | **4.87×** (78 dmg · 414 ARM) | **5.34×** (85.5 dmg · 454 ARM) |
| iLvl 50 | **3.44×** (55.1 dmg · 292 ARM) | **4.27×** (68.3 dmg · 363 ARM) | **5.30×** (84.8 dmg · 450 ARM) | **5.71×** (91.4 dmg · 486 ARM) | **6.26×** (100.2 dmg · 532 ARM) |
| iLvl 60 | **4.03×** (64.5 dmg · 343 ARM) | **5.00×** (80 dmg · 425 ARM) | **6.21×** (99.4 dmg · 528 ARM) | **6.69×** (107.1 dmg · 569 ARM) | **7.34×** (117.4 dmg · 624 ARM) |
| iLvl 70 | **4.73×** (75.6 dmg · 402 ARM) | **5.86×** (93.8 dmg · 498 ARM) | **7.28×** (116.5 dmg · 619 ARM) | **7.85×** (125.5 dmg · 667 ARM) | **8.60×** (137.6 dmg · 731 ARM) |

## 10. Simulated 5-Wave Tight Loot Economy (10,000 Sorties)

> Modeled across Waves 1–4 (24 regular mobs + 2 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **1.93** (plus **0%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (24 kills) | 2.57% | 0.62 | 77.7% | 20.6% | 1.7% | 0% | Boss Tier |
| Elite Ace (2 kills) | 11.1% | 0.22 | 29.6% | 51% | 19.5% | 0% | Boss Tier |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 26.2% | 73.8% | 0% | Boss Tier |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.09 | 13.7% | 57.1% | 29.2% | 0% | Boss Tier |
| Boss Timeless Relic Roll | 0% | 0.00 | — | — | — | 100.0% | Timeless |

## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)

> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stage 1-1 | Tabby Scout (Act 1 Start) | **Lv 1** (drops iLvl 1) | 62 HP | 12 dmg / 410 acc | Starter 3s · Std iLvl 1 | **0.5s** (137 DPS) | **100 EHP** (0 cubes) |
| Stage 1-4 | Baron von Whiskers (Act 1 Boss) | **Lv 10** (drops iLvl 10) | 3796 HP | 45 dmg / 528 acc | Act 1 3s · Brass iLvl 7 | **20.9s** (182 DPS) | **190 EHP** (3 cubes) |
| Stage 2-4 | Arachne von Silk (Act 2 Boss) | **Lv 20** (drops iLvl 20) | 10292 HP | 74 dmg / 859 acc | Act 2 4s · Brass iLvl 17 | **19.2s** (537 DPS) | **252 EHP** (4 cubes) |
| Stage 3-4 | Ignis von Vulcan (Act 3 Boss) | **Lv 30** (drops iLvl 30) | 26173 HP | 121 dmg / 1375 acc | Act 3 5s · Ace iLvl 27 | **12.3s** (2120 DPS) | **1001 EHP** (6 cubes) |
| Stage 4-4 | Lord Purr-dition (Act 4 Boss) | **Lv 40** (drops iLvl 40) | 66047 HP | 185 dmg / 2352 acc | Act 4 6s · Ace iLvl 37 | **24.5s** (2691 DPS) | **1398 EHP** (7 cubes) |
| Stage 5-4 | Baron Mk.2 (Act 5 Boss) | **Lv 50** (drops iLvl 50) | 102011 HP | 216 dmg / 2521 acc | Act 5 8s · Leg iLvl 47 | **16.4s** (6204 DPS) | **4290 EHP** (9 cubes) |

## 12. Armored Enemy Benchmark (Act 3 Regular Intro & Endless Dark Armor Shells)

> Chance-based Armor Shells debut in **Act 3** strictly on regular mobs (`24%`, + scripted intro tutorial), expand to all classes in **Act 4** (`22–40%`), scale up in **Endless Dark** (`28–55%` mobs/elites, `100%` bosses & minibosses), and spawn on `100%` of combat hostiles during **Ironclad Plating** Bounties. Intact Armor grants `22%` DR; shattering triggers `3.5s` **Armor-Broken** (`+25%` dmg taken). Benchmarks: Act 3 Lv 25 Armored Regular (528 HP + 116 Armor, Brass iLvl 25), Dark Lv 55 Void Elite (11,374 HP + 3,185 Armor), and Dark Lv 55 Nyx (130,758 HP + 39,227 Armor) on Ace iLvl 55 Clockwork Rotary.

| Build | Dark Base ST DPS | Armor Bonus | Act 3 Reg Break / TTK | Dark Elite Break / TTK | Dark Boss Break / TTK | Effective Armored DPS |
| --- | ---: | ---: | --- | --- | --- | --- |
| Direct Brass Rivet (No Pierce) | 6,393 | **1.00×** | 0.11s / **0.43s** | 0.64s / **2.06s** | 7.87s / **27.44s** | **6,194** (+0% speed) |
| Piercing + Brass Hybrid (PRC+HVY) | 4,023 | **1.77×** | 0.11s / **0.61s** | 0.57s / **2.83s** | 7.05s / **38.68s** | **4,395** (+12% speed) |
| Full Armor-Cracker (PRC×2) | 2,501 | **3.28×** | 0.1s / **0.79s** | 0.5s / **4.17s** | 6.14s / **57.55s** | **2,954** (+20% speed) |
| Thermal Overpressure Fire (OVP) | 5,418 | **1.00×** | 0.13s / **0.49s** | 0.75s / **2.43s** | 9.28s / **32.54s** | **5,224** (+0% speed) |
| Pierce + Deadeye Lance (PRC+EYE) | 2,914 | **1.87×** | 0.14s / **0.82s** | 0.75s / **3.87s** | 9.21s / **53.21s** | **3,195** (+13% speed) |

## 13. Sawtooth + Ricochet + On-Bounce Cascade Stress Test

> Dedicated stress test for `Sawtooth Disc` paired with `Ricochet Rim` and `On Bounce` (including double-bounce cascades), tracking both DPS competitiveness against non-bounce staples and Overcharge projectile-rate saturation.

| Cascade Build | Single/Boss DPS | Swarm DPS | Proj/s | Overcharge Risk |
| --- | ---: | ---: | ---: | --- |
| 5s Baseline Non-Bounce (3× + HVY + RVT → HIT→ → MNE) | **3,475** (S+) | **4,356** (S+) | 16/s | None |
| 5s Sawtooth Bounce (SAW → BNC→ → MNE) | **1,127** (S+) | **2,056** (S+) | 4/s | None |
| 5s Ricochet Sawtooth (RIC + SAW → BNC→ → MNE) | **1,472** (S+) | **3,226** (S+) | 5/s | None |
| 5s Multicast Bounce (3× + RIC + SAW → BNC→ → MNE) | **2,466** (S+) | **6,348** (S+) | 12/s | None |
| 8s Double Bounce Cascade (3× + RIC + SAW → BNC→ → SAW → BNC→ → HVY + MNE) | **20,654** (S+) | **51,015** (S+) | 29/s | None |
| 8s Max Bounce Cascade (3× + RIC + SAW → BNC→ → 3× + SAW → BNC→ → MNE) | **23,493** (S+) | **60,366** (S+) | 71/s | None |

## 14. Session 9 Theorycraft & Exploit Audits

### 14A. Mixed-iLvl Exploit Audit (`iLvl 75` Ace Projectile + `iLvl 15` Standard Supports vs. Full `iLvl 75` Ace)

| Build Archetype | Full iLvl 75 ST | Exploit Mix ST | ST DPS Retained | Swarm Retained |
| --- | ---: | ---: | ---: | ---: |
| 2× Double Shot + Choke + Rapid + Rivet | 17,391 | 2,376 | **14%** | 14% |
| Tri-Fan + Double Shot + Choke + Deadeye + Rivet | 14,403 | 1,946 | **14%** | 14% |
| Deadeye + Rivet → On-Crit → Heavy + Vortex | 17,181 | 4,007 | **23%** | 21% |
| Ricochet + Sawtooth → On-Bounce → Heavy + Mine | 5,803 | 2,320 | **40%** | 37% |
| Rapid ×2 + Heavy + Arc Spark | 7,960 | 3,270 | **41%** | 41% |

### 14B. Weapon Chassis Upgrade Relevance (`Endless Dark Lv 50 → 60 → 70` · Ace 6-Slot Spark-Coil)

| Upgrade Scenario (Baseline: All iLvl 50) | ST DPS | Delta vs. All-50 |
| --- | ---: | ---: |
| Baseline (Weapon 50 · Proj 50 · Supports 50) | 5,748 | 0.0% |
| **Weapon Chassis +10 iLvl** (60 / 50 / 50) | 6,550 | **+14.0%** |
| **Weapon Chassis +20 iLvl** (70 / 50 / 50) | 7,425 | **+29.2%** |
| Projectile +10 iLvl (50 / 60 / 50) | 6,735 | +17.2% |
| Supports +10 iLvl (50 / 50 / 60) | 6,076 | +5.7% |
| Full Rig +10 iLvl (60 / 60 / 60) | 8,111 | +41.1% |

### 14C. Endless Dark S-Tier / S++ vs. B-Tier Ratio & Unupgraded Depth Reach

> North Star: S-tier builds should land around **`1.8×–2.4×` B-tier DPS** and clear **`~4–6` depths ahead**, never steamrolling `10+` depths unupgraded.

| Depth & Slot Band | B-Tier Kit (DPS · Tier · Reach) | S-Tier Build (DPS · Tier · Ratio · Reach) | S++ Meta-Breaker (DPS · Tier · Ratio · Reach) |
| --- | --- | --- | --- |
| **D-1** (Lv 41, 6s) | 3,103 (B, +8d) | 6,939 (S, **2.24× B**, +19d) | 6,630 (A, **2.14× B**, +17d) |
| **D-15** (Lv 55, 7s) | 5,388 (B, +8d) | 12,343 (S, **2.29× B**, +18d) | 1,901 (D, **0.35× B**, +0d) |
| **D-30** (Lv 70, 8s) | 8,024 (A, +13d) | 35,748 (S+, **4.46× B**, +20d) | 4,394 (D, **0.55× B**, +0d) |
| **D-45** (Lv 85, 8s) | 14,978 (A, +5d) | 60,577 (S+, **4.04× B**, +5d) | 7,550 (D, **0.50× B**, +0d) |
| **D-50** (Lv 90, 8s) | 17,836 (A, +0d) | 72,700 (S, **4.08× B**, +0d) | 9,035 (D, **0.51× B**, +0d) |

### 14E. Forge v2 Masterwork Gate (§6.5: ≤ +6% over the current ceiling per stamp)

> Endless Dark brackets (5-slot iLvl 45, 8-slot iLvl 65). Weapon options: Damage ×1.05 · Cadence ×1.05 · Overcharge +0.15. Module: a 75th-pct Sky Warden +Dmg affix sealed ×1.3, gated on a kitted rig (every module carries the roll); the lone-affix column is the inflated worst case, reported for honesty. Worst gated delta +5.9% → **PASS**. Temper keeping affixes and Calibrator choice don't change base stats, so the affix-free sweeps above are unaffected.

| Build | Base ST / SW | Damage ST / SW | Cadence ST / SW | Overcharge ST / SW | Sealed Affix (kitted) ST / SW | Sealed Affix (lone) ST / SW |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| CRT → RPD → CHK → 3× → RVT | 8429 / 8146 | +4.7% / +4.7% | +5.1% / +5.1% | +0.0% / +0.0% | +5.8% / +5.8% | +6.0% / +6.0% |
| CRT → RPD → CHK → 2× → RVT | 8399 / 8117 | +4.5% / +4.5% | +4.2% / +4.2% | +0.0% / +0.0% | +5.5% / +5.5% | +5.5% / +5.5% |
| AFB → RPD → CHK → 2× → RVT | 8172 / 7897 | +4.5% / +4.5% | +4.7% / +4.7% | +0.0% / +0.0% | +5.5% / +5.5% | +5.5% / +5.5% |
| CST → KIL→ → 6× → FRK → RAY | 388 / 113826 | +4.1% / +5.1% | +4.1% / +4.9% | +0.0% / +0.0% | +0.0% / +5.7% | +0.0% / +5.8% |
| CST → KIL→ → FRK → 3× → RAY | 399 / 108740 | +4.0% / +5.1% | +4.0% / +4.8% | +0.0% / +0.0% | +0.0% / +5.8% | +0.0% / +5.7% |
| GLV → KIL→ → 6× → FRK → RAY | 551 / 105202 | +5.3% / +5.1% | +5.1% / +5.1% | +0.0% / +0.0% | +0.0% / +5.7% | +0.0% / +5.8% |
| VTX → PLS→ → CHK → 3× → GLV → CRT→ → HVY → MGM | 79462 / 253338 | +5.0% / +5.0% | +5.0% / +5.0% | +0.0% / +0.0% | +4.1% / +4.6% | +4.3% / +4.8% |
| VTX → PLS→ → CHK → 3× → GLV → CRT→ → DRF → MGM | 78973 / 292809 | +5.0% / +5.0% | +5.0% / +5.0% | +0.0% / +0.0% | +4.1% / +4.8% | +4.3% / +4.9% |
| VTX → PLS→ → CHK → 3× → GLV → CRT→ → CHK → MGM | 77046 / 237352 | +5.0% / +5.0% | +5.0% / +5.0% | +0.0% / +0.0% | +4.0% / +4.6% | +4.3% / +4.7% |
| VTX → PLS→ → CHK → 3× → GLV → PLS→ → HVY → MNE | 76398 / 170622 | +5.0% / +5.0% | +5.0% / +5.0% | +0.0% / +0.0% | +4.0% / +4.1% | +4.2% / +4.3% |
| CST → KIL→ → FRK → RAY → KIL→ → 6× → FRK → RAY | 938 / 2242742 | +5.0% / +5.0% | +3.9% / +4.7% | +0.0% / +0.0% | +5.7% / +0.0% | +5.7% / +0.0% |
| CST → KIL→ → FRK → 3× → RAY → KIL→ → FRK → RAY | 919 / 2192260 | +4.9% / +5.0% | +4.0% / +4.9% | +0.0% / +0.0% | +5.8% / +0.0% | +5.8% / +0.0% |
| CST → KIL→ → FRK → RAY → KIL→ → FRK → 3× → RAY | 945 / 2100668 | +5.0% / +5.0% | +4.2% / +5.1% | +0.0% / +0.0% | +5.7% / +0.0% | +5.7% / +0.0% |
| GLV → KIL→ → FRK → RAY → KIL→ → 6× → FRK → RAY | 1334 / 2068765 | +5.1% / +5.0% | +4.9% / +4.9% | +0.0% / +0.0% | +5.9% / +0.0% | +5.9% / +0.0% |

### 14D. Multi-Stat Stacking Elasticity (Ace iLvl 60 · 8-Slot Clockwork Rotary)

| Stacking Axis | Base (`RVT`) | 1× Stack | 2× Stack | 3× Stack |
| --- | ---: | ---: | ---: | ---: |
| Additive % Dmg (`Heavy Shot`) | 1,857 | 3,227 (1.74×) | 4,198 (1.30× step, 2.26× tot) | 4,927 (1.17× step, 2.65× tot) |
| Attack Speed (`Rapid Fire`) | 1,857 | 2,939 (1.58×) | 2,939 (1.00× step, 1.58× tot) | 2,939 (1.00× step, 1.58× tot) |
| Multicast (`Double Shot` + Choke) | 1,857 | 5,334 (2.87×) | 6,371 (1.19× step, 3.43× tot) | 5,871 (0.92× step, 3.16× tot) |
| Crit Scaling (`Deadeye Lens`) | 1,857 | 3,229 (1.74×) | 3,607 (1.12× step, 1.94× tot) | 3,427 (0.95× step, 1.85× tot) |
| Trigger Depth (`On-Hit` Chain) | 1,857 | 3,502 (1.89×) | 5,519 (1.58× step, 2.97× tot) | 7,144 (1.29× step, 3.85× tot) |
