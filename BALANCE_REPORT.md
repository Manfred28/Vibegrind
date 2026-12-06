# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **2893ms** · Evaluated **10148** builds + **10,000** 5-wave loot sorties directly through the production compilers.

## Benchmark Enemy Level & HP Calibration
- **Stage 1-1 Tabby Scout (Lv 1)**: 62 HP
- **Stage 1-1 Calico Bomber (Lv 1)**: 118 HP
- **Swarm Pack Model (Lv 1)**: 5 enemies @ 87 avg HP
- **Stage 1-4 Boss — Baron von Whiskers (Lv 10)**: 3156 HP (**Single-Target** benchmark)
- **Stage 2-4 Boss — Dreadnought / Matriarch Tier (Lv 20)**: 7323 HP
- **Stage 5-4 Boss — Endgame Tier (Lv 50)**: 96195 HP

## 1. Automated Regression Invariants

| Status | Invariant | Details |
| --- | --- | --- |
| PASS | Parent -90% penalty inherits across Depth 0 → 1 → 2 | D0=0.1x (2 dmg), D1=0.09x (2 dmg), D2=0.1935x (3 dmg) |
| PASS | Parent multicast penalty (Twin 0.80×) inherits into On-Hit child | D0=0.8x (13 dmg), D1=0.72x (17 dmg, expected 17) |
| PASS | Weapon chassis baseStats.damageMult (1.24×) does not double-compound | D0=20, D1=20, D2=20 (expected 20 at all 3 depths) |
| PASS | Trailing modifiers/triggers never wrap and add 0 cooldown overhead | Clean=16 dmg @ 0.19s vs Trailing=16 dmg @ 0.19s (unused: 1,2,3) |
| PASS | 1,000-sample weapon fuzzer: contiguous leading locks (0..k), never penultimate/last, +2 iLvl bonus | 1,000 / 1,000 dropped weapons valid |
| PASS | Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers) | Blocks=1, P1=1x (16 dmg), P2=2x (17 dmg), Matches [P1+Trig+Multi+P2]=true |
| PASS | Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast | Blocks=1, Primary=2x Flak Canister, UnusedSlots=1 |
| PASS | Defense hard caps strictly < 100% & Tabled Boss Relics drop rate = 0% | MaxArm=90% (cap 90%), MaxEva=85% (cap 85%), BossRelic=0% (tabled) |
| PASS | PoE Evasion Entropy converges cleanly with zero unlucky hit streaks | Target=75.0% -> Observed=75.00%, MaxConsecutiveHits=1 |
| PASS | Activated Cube Synergies beat High-Output Plain (+25%+, A/S tier) & Plain beats Unactivated (+20%+) | Unact(0/9)=769 (B) < Plain(9H-O)=972 (A) < Active(9/9)=1489 (A) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=8.3 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |
| PASS | Item Level vs Rarity monotonicity: +9 iLvl (Campaign Lv 1–40) & +15 iLvl (Endless Dark Lv 41–90) > +1 Rarity across all 43 archetypes | 1880/1880 deterministic comparisons strictly monotonic (iLvl 1–84) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 11/11 Relics verified level-agnostic & Legendary |
| PASS | 10× Act/Tier Level ↔ iLvl coupling: W1–5=Lv 1–10, W6–10=Lv 11–20, W21–25=Lv 41–50 | Waves 1–25 verified (W1=Lv1, W5=Lv10, W6=Lv11, W10=Lv20, W25=Lv50) · 135/135 drops matched tier iLvl |
| PASS | 10,000-stage Campaign Loot Economy: ~1.8–2.4 drops/stage, 0% tabled Legendaries & 0% tabled Relics | Mob=2.59% (0 Leg), Elite=11.0% (0 Leg), Finale=1.10 (73.4% Ace, 0% Leg, 0% Relic), Total/Stage=1.94 |
| PASS | 10× Gear-Up Curve (2.32× HP / 1.58× Dmg / 1.37× iLvl per 10 Lv): iLvl 1 falls off by Act 3 while geared builds hold | Lv1 Tabby=0.44s, iLvl1 vs Lv21 Tabby=2.4s (Geared Lv27=0.12s), iLvl1 vs Lv41 Tabby=15.5s, Naked Lv30/50 Heavy=0.88/0.45 hits, Lv20 Boss=6.1s, Lv50 Boss=6.4s (Mitigated=15.2 hits) |
| PASS | All 11 Projectile Archetypes carry distinct signature mechanics & zone radius caps hold | RVT, FLK, FLR, ARC, SAW, NAP(92->96px), GLV(+25%), MNE(58px), VTX(58->60px), MRT(3 slag, +26% Scorch), SOL(+18% Sunder, 2 wisps) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=111/SW=293 (Swarm Clear), Nova+HVY+NAP ST=49/SW=200 vs 2×HVY+RVT ST=127 & 2×HVY+SAW ST=82 |
| PASS | Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag | Solo NAP=0.912s (1.10/s), Rapid+NAP=0.65s, Multi[ARC/NAP]=0.15s/0.882s (Fast=0.723s, Slow=1.026s), Trig[RVT→ARC vs RVT→NAP]=0.205s vs 0.444s |
| PASS | Smooth Weapon Slot Ladder: L1–10=3s, L15+=4s+, L21–24=4–5s, L25–30=5s, L45–50=7s, L61+ reaches 9–10s | L10=3-3s, L15=4-4s, L22=4-5s, L25=5-5s, L45=7-7s, L65 Leg max=10s (cap 10) |
| PASS | Deadeye Lens + On-Crit synergy: 0% crit parent gains nothing; Deadeye+Rivet→Crit spikes cleanly | Arc(0%crit)→CRT→SAW=56 vs Bare Arc=89 · Deadeye+RVT→CRT→SAW=195 vs Deadeye+RVT=122 |
| PASS | Sniper Choke tightens Triple Fan Boss DPS (+15%+) without collapsing 6-Way Nova ring | Tri+RVT=110 -> Choke+Tri+RVT=158 ST DPS · Choke+Nova pattern=ring |
| PASS | Heavy Drift slows rounds, extends lifetime, and strictly obeys Napalm 115px cap | Speed 498->115, Life 0.88s->3.18s, Zone 115px (<=115px) |
| PASS | Splitting Fork spikes Swarm clear & Magneto-Snare/Sky-Mine caps hold (6 vortices / 18 mines) | Fork+RVT SW=263 vs Bare=96 · Nova+VTX ST=59/SW=152 · Caps=6/18 |
| PASS | On-Expire trigger amplifies Sky-Mine & Glaive payoffs while enforcing heavy trigger cast-time drag | MNE→EXP→FLK SW=210 vs Bare MNE=135 · GLV→EXP→ARC 0.496s vs NAP 0.735s |
| PASS | Outlier Rebalance: Choked Tri-Fan beats 6-Way Nova on Boss ST & buffed On-Hit rivals Fuse | Choke+Tri+SAW=119 > Nova+HVY+SAW=47 · RVT→HIT→SAW=126 vs RVT→FUSE→SAW=133 |
| PASS | Area-Level Defense Decay: 50% Lv1 Armor & Evasion smoothly drop across Area Lv 1→41 | EVA 410: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% · ARM 120: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% |
| PASS | Unified iLvl Slot Bands Across All Chassis Archetypes (L22=4–5s, L42=6–7s) with distinct frame DPS | All frames: L22=4-5s, L42=6-7s · 4s Bulldog ST=1391 vs 4s Sopwith ST=1198 |
| PASS | Endless Drop Density Normalization (W6+ throttled, W1–5 intact) & +15% Enemy Bullet Speed | Density[W1=1, W4=1, W6=0.56, W7=0.494, W12=0.37] · EndlessDiminish[1→0.44→0.14] · BulletSpd=1.15× |
| PASS | Strict Weapon iLvl Cap (<= monsterLevel) & Max-1 Wave Event per Stage (Act 1 clean, Act 2+ ~42%) | WeaponCapViolations=0/500 · Act1Events=0 · MaxEvents/Stage=1 · Act2–4 Stage Event Rate=42.1% |
| PASS | Canonical Act Sky Event Unlocks (Act 1 clean, Act 2+ & Endless Dark Gilded Baron-only) & 5-Wave/Event LOOT_FLOOD | A1=[] · A2–5=[treasure_cat] · Flood(3w:5c=true, 5ev=false, 6ev=true | 5wDark:5c=false, 6c=true) |
| PASS | Act 3 Signature Kit: Magma Mortar + Thermal Overpressure combo & Obsidian Core Mantle (+18% ARM/Hull) | Mortar SW=460 -> Thermal+MRT→EXP→NAP SW=2012 · OVP Burn +58%→+95% · Mantle ARM 302→356, Hull 193→228 |
| PASS | Act 3 Molten Core Biome (Lv 21–30, Boss Ignis) & Combo-Gated Act 1→4 Unlock Ladder | Act 3=molten_core (Lv 21–30, Boss=boss_ignis) · Unlocks A1=7 → A2=15 → A3=24 → A4=30/30 |
| PASS | Act 4 Signature Kit: Soul-Shard Lance + On-Bounce (cap 2) & Crimson Soul-Shard (Hull→ES +20% rate) | SAW ST=458 → RIC+SAW→BNC→EYE+SOL ST=3361 · 0-bounce RVT→BNC=625 <= Bare=729 · SoulShard Hull 100→85, ES 214→247 (11 relics) |
| PASS | Act 4 Ashen Sanctum (Lv 31–40, Boss Purr-dition) & Act 5+ 4-Biome Cycle (Mk.2) | A4=ashen_sanctum(Lv31–40,boss_purrdition) · Cycle: A5=twilight_airspace → A6=cinder_caverns → A7=molten_core → A8=ashen_sanctum |
| PASS | v1.7.0 Overhaul: Additive +Dmg% × Mult Penalties, Stackable Homing Cap, Diminishing Vortex, Loot Weights & Act Evaluator | HVY+HVY+2×=1.568× (exp 1.568×) · Homing=22°/44° · VTX=58→89px · AvgDrop W7.8%/M66.8%/C25.5% · Starter A1(C 0.87×)→A3(D 0.12×) |
| PASS | Zero-Dead-Slot Preset & Benchmark Integrity Audit (Act 1–6 Kits, Curated & Progression Builds) | 29/29 presets & benchmarks verified (0 unused slots, 0 warnings, 0 no-op triggers, 100% Act-unlocked & active cube synergies) |
| PASS | Targeted Drop Bias Focus, Act 2 Spider Lunge Buff & Stage 1-1 Tutorial Combo | ProjBias M88%/C8% (73% atk mods) · ModBias M88%/C8% (91% support) · DefBias C67% · SpiderLunge=40dmg · TutCombo=1blk/1trig |
| PASS | Intra-Act iLvl Variance & Boss Chase: higher stages lean higher, A1 Boss chase lands 15–19, weapons <= areaLevel | Act 3 Avg Module iLvl: 3-1=21.91 → 3-2=24.04 → 3-3=27.27 → 3-4=29.25 · A1 Boss Chase=190/400 in [15..19] (OOB=0) · WpnViolations=0 |
| PASS | ES-Unarmored Fix, Weapon+Projectile Drought, Stage Grading, Heavy Drift & Tortie/Gilded Tuning | ES0Arm=40/60hull vs ES2000Arm=40/20hull · WpnDrought=true · ProjDrought=true · A3-1(8.9s)<A3-4(19.1s) · DriftSpd=0.45/+75ms · GildedHP=520 |
| PASS | Rarity-First Power Curve (iLvl15 Ace > iLvl25 White), Shotgun Flak Range Tiers & Stage 1-2 Defense Pair | iLvl15Ace=2.27× > iLvl25Std=1.94× < iLvl25Brass=2.41× · Ranges: Flak=285px < Arc=634px < Rivet=1073px < Lance=1160px · Stage1-2PairSynergies=2/2 |
| PASS | Sawtooth Rebalance, Piercing Tip -4% Trade-off, On-Bounce Buff & Act 5+ Parity/Boss Cycling | SAW=16dmg/0.56×/P1/B2/1.75s · PRC=0.96× · BNC=1.32× · 4-4→5-1 HP: Imp(1971)<Tabby(2188), Purr(55927)<Baron5-1(60308)<Baron5-4(96195) · 5-2 Target=2517 (S) |
| PASS | v1.7.2 Ricochet Identity, Outlier Trims, Homing Buff, Stage-Scaled Kits & DPS_MODEL_DRIFT Flag | SAW_ramp=0.32 · BNC=1.32× · KIL=2.15× · SOL_wisp=0.3× · HOM=+10%Spd/+8%Crit · Kit4-1(Lv31/6c)→4-4(Lv40/7c) · DriftFlag=true |
| PASS | v1.8.0 Gilded Baron Bazaar Economy, Exponential Scrip Curve, Shelf Integrity, Act Escalation & 1-Weapon/Stage Cap | A1→A2=51%, A1→A4=13% · BuyPower[A2=25%, A3=25%, A4=25%] · HoarderA4=41% · WpnSlot=48% (viol=0) · Specials=82/500 · BaronActRate=95% (A1=0) · 2ndWpnCapViol=0 |
| PASS | v1.9.x The Endless Dark (D-1..D-50): 5 Waves, Lv 5 T2 Void Bosses, 1.68×/10Lv HP, Multicast iLvl & Void Roster | NyxHP Lv50=101116→Lv90=805486 · 5Waves=true · Lv5T2Boss=true · DS(L1=0.8722→L45=1.0991→L80=1.2283) · Dark±2OOB=0/0 · T2Fixed15-50=true · DevKits=true |
| PASS | Chance-Based Enemy Armor (Act 3 Regulars -> Dark), Ironclad Bounty, Piercing Shred, Thermal Overpressure & Ricochet Scaling | Act1-2=0/1200 · Act3Reg=24% (Spec=0/1200) · Act4Boss=34% · DarkElite=56% · IroncladBounty=300/300 (Cat=0) · PRC(shred 75%→234%, break 5.13s vs 5.5s) · RIC(life 1.06×→1.18×) · OVP(Flare +88% ST, Napalm +113% SW) |
| PASS | Sawtooth + Ricochet + On-Bounce Cascade Stress Test & Buffed Outlier Payoffs | SAW+RIC+BNC 5s(8594 ST / 23079 SW vs Peer 8004/15172) · 8sCascade=120952 ST (35/s) · 8sMax=179404 ST (90/s) · CritEng=6918 vs Exp=6784 · FireSW=8366 · VtxST=5674 · ForkSW=6520>HVY=3342 |

## 2. Automated Balance Alerts

- **Alert**: On-Kill underperforms On-Hit in 3-slot Swarm (401 vs 467 DPS) — consider buffing On-Kill payload multiplier.
- **Alert**: 1 Standard 3-slot combo(s) hit S+ Single-Target (>240 DPS / <6s Boss TTK); top: RVT → CRT→ → VTX (257 DPS).
- **Alert**: 225 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → 6× → RVT (791/s).
- **Alert**: Spatial utility note: "Sawtooth Disc" appeared in 1/120 static top builds (hard to measure: Bounce-cascade specialist verified in Section 13 (RIC + SAW → BNC→ beats 5s non-bounce peers by +52% Swarm & cascades to 179k ST / 717k SW)).
- **Alert**: Low outlier alert (RE-EVALUATE): "Napalm Canister" appeared in only 3/120 top builds (2/60 ST, 1/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "Thermal Overpressure" appeared in only 2/120 top builds (2/60 ST, 0/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "On Hit" appeared in only 3/120 top builds (0/60 ST, 3/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "0.45s Fuse" appeared in only 2/120 top builds (2/60 ST, 0/60 Swarm) — below 4/120 viability threshold.
- **Alert**: Low outlier alert (RE-EVALUATE): "On Crit" appeared in only 3/120 top builds (3/60 ST, 0/60 Swarm) — below 4/120 viability threshold.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **141** (A) | **195** (B) | 22.4s | 9/s | 47/65 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **111** (B) | **237** (A) | 28.4s | 5/s | 37/79 | Balanced |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **66** (C) | **298** (A) | 47.8s | 4/s | 22/99 | Swarm Clear |
| Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial) | **135** (A) | **348** (S) | 23.4s | 2/s | 45/116 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **133** (A) | **158** (B) | 23.7s | 6/s | 44/53 | Boss / Single |
| Mid 4s (iLvl 25) · Homing + Tri-Fan + Arc | **765** (S+) | **1757** (S+) | 4.1s | 12/s | 191/439 | Balanced |
| Mid 5s (iLvl 45) · Heavy + Rivet → On-Hit → Twin + Flak | **4953** (S+) | **9559** (S+) | 0.6s | 9/s | 991/1912 | Balanced |
| Mid 5s (iLvl 45) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **1927** (S+) | **12462** (S+) | 1.6s | 5/s | 385/2492 | Swarm Clear |
| Mid 5s (iLvl 45) · Pierce + Sawtooth → On-Kill → Nova + Flare | **492** (S) | **18333** (S+) | 6.4s | 42/s | 98/3667 | Swarm Clear |
| Endgame 8s Boss (iLvl 65) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **28334** (S+) | **70014** (S+) | 0.1s | 9/s | 3542/8752 | Balanced |
| Endgame 8s Swarm (iLvl 65) · Rapid + Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **3550** (S+) | **410919** (S+) | 0.9s | 139/s | 444/51365 | Swarm Clear |
| Mid 4s (iLvl 25) · Deadeye + Rivet → On-Crit → Sawtooth (Crit Sniper) | **1066** (S+) | **1289** (S+) | 3s | 6/s | 267/322 | Boss / Single |
| Mid 4s (iLvl 25) · Choke + Tri-Fan + Gyro-Glaive (Return Cut) | **903** (S+) | **1880** (S+) | 3.5s | 6/s | 226/470 | Balanced |
| Mid 5s (iLvl 45) · Drift + Magneto-Snare → On-Expire → Twin + Sky-Mine | **5205** (S+) | **10125** (S+) | 0.6s | 4/s | 1041/2025 | Balanced |
| Endgame 8s Stress (iLvl 65) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **9432** (S+) | **106262** (S+) | 0.3s | 268/s | 1179/13283 | Swarm Clear |
| Act 4 Signature 6s (iLvl 37) · Deadeye + Sawtooth → On-Bounce → Twin + Soul-Shard Lance | **2634** (S+) | **6969** (S+) | 1.2s | 9/s | 439/1162 | Balanced |
| Pinnacle 10s Boss (iLvl 65) · Deadeye + Choke + Tri + Rivet → Crit → Heavy + Twin + Glaive → Expire → Saw | **506772** (S+) | **769602** (S+) | 0s | 38/s | 50677/76960 | Boss / Single |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 6204 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | RVT → CRT→ → VTX | **257** (S+) | **251** (A) | 12.3s | 4/s | 86/84 | Boss / Single |
| 2 | RVT → CRT→ → NAP | **228** (S) | **278** (A) | 13.8s | 3/s | 76/93 | Boss / Single |
| 3 | RVT → EXP→ → VTX | **205** (S) | **233** (A) | 15.4s | 6/s | 68/78 | Boss / Single |
| 4 | ARC → EXP→ → VTX | **202** (S) | **274** (A) | 15.6s | 7/s | 67/91 | Boss / Single |
| 5 | FLR → EXP→ → VTX | **201** (S) | **263** (A) | 15.7s | 5/s | 67/88 | Boss / Single |
| 6 | RPD → RPD → FLR | **197** (S) | **333** (S) | 16s | 8/s | 66/111 | Balanced |
| 7 | RPD → OVP → FLR | **196** (S) | **299** (A) | 16.1s | 6/s | 65/100 | Balanced |
| 8 | CRT → RPD → RVT | **194** (S) | **194** (B) | 16.3s | 8/s | 65/65 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PRC → FRK → ARC | **85** (B) | **518** (S+) | 37.1s | 4/s | 28/173 | Swarm Clear |
| 2 | PRC → FRK → MNE | **78** (C) | **504** (S+) | 40.5s | 2/s | 26/168 | Swarm Clear |
| 3 | RPD → FRK → ARC | **158** (A) | **479** (S+) | 20s | 8/s | 53/160 | Swarm Clear |
| 4 | PRC → FRK → FLK | **76** (C) | **471** (S+) | 41.5s | 3/s | 25/157 | Swarm Clear |
| 5 | GLV → HIT→ → MNE | **140** (A) | **467** (S+) | 22.5s | 8/s | 47/156 | Swarm Clear |
| 6 | RPD → FRK → FLR | **160** (A) | **459** (S) | 19.7s | 5/s | 53/153 | Swarm Clear |
| 7 | PRC → FRK → FLR | **97** (B) | **458** (S) | 32.5s | 3/s | 32/153 | Swarm Clear |
| 8 | PRC → FRK → RVT | **92** (B) | **454** (S) | 34.3s | 4/s | 31/151 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 6× → NAP | **14** (D) | **58** (D) | 225.4s | 14/s | 5/19 | Swarm Clear |
| 2 | 6× → 6× → FLR | **19** (D) | **87** (D) | 166.1s | 27/s | 6/29 | Swarm Clear |
| 3 | 6× → 6× → ARC | **20** (D) | **100** (C) | 157.8s | 31/s | 7/33 | Swarm Clear |
| 4 | 6× → 6× → RVT | **20** (D) | **53** (D) | 157.8s | 31/s | 7/18 | Swarm Clear |
| 5 | 6× → 6× → FLK | **21** (D) | **108** (C) | 150.3s | 25/s | 7/36 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 45 · 2079 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CRT → CHK → 3× → 3× → RVT | **12662** (S+) | **12689** (S+) | 0.2s | 34/s | 2532/2538 | Boss / Single |
| 2 | CRT → CHK → 3× → 3× → SOL | **12200** (S+) | **18194** (S+) | 0.3s | 23/s | 2440/3639 | Boss / Single |
| 3 | CHK → 3× → 3× → 2× → MNE | **12037** (S+) | **26528** (S+) | 0.3s | 37/s | 2407/5306 | Balanced |
| 4 | CRT → 3× → 3× → 2× → MNE | **11372** (S+) | **33784** (S+) | 0.3s | 37/s | 2274/6757 | Swarm Clear |
| 5 | CRT → CHK → 3× → 3× → MNE | **11292** (S+) | **24885** (S+) | 0.3s | 19/s | 2258/4977 | Balanced |
| 6 | CHK → 3× → 3× → 2× → FLR | **11154** (S+) | **22543** (S+) | 0.3s | 53/s | 2231/4509 | Balanced |
| 7 | HVY → 3× → 3× → 2× → MNE | **10928** (S+) | **32465** (S+) | 0.3s | 36/s | 2186/6493 | Swarm Clear |
| 8 | CRT → 3× → 3× → 2× → RVT | **10897** (S+) | **16709** (S+) | 0.3s | 62/s | 2179/3342 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → GLV → KIL→ → MNE | **461** (S) | **211999** (S+) | 6.8s | 43/s | 92/42400 | Swarm Clear |
| 2 | GLV → KIL→ → GLV → KIL→ → GLV | **461** (S) | **187764** (S+) | 6.8s | 43/s | 92/37553 | Swarm Clear |
| 3 | GLV → KIL→ → GLV → KIL→ → MGM | **458** (S) | **160091** (S+) | 6.9s | 43/s | 92/32018 | Swarm Clear |
| 4 | GLV → KIL→ → GLV → KIL→ → FLK | **475** (S) | **156008** (S+) | 6.6s | 44/s | 95/31202 | Swarm Clear |
| 5 | GLV → KIL→ → GLV → KIL→ → SOL | **472** (S) | **136464** (S+) | 6.7s | 44/s | 94/27293 | Swarm Clear |
| 6 | GLV → KIL→ → GLV → KIL→ → FLR | **480** (S) | **136196** (S+) | 6.6s | 45/s | 96/27239 | Swarm Clear |
| 7 | GLV → KIL→ → GLV → KIL→ → SAW | **462** (S) | **119953** (S+) | 6.8s | 43/s | 92/23991 | Swarm Clear |
| 8 | GLV → KIL→ → 3× → 3× → MNE | **452** (S) | **113273** (S+) | 7s | 76/s | 90/22655 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 65 · 1848 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | RIC → ARC → BNC→ → CRT → 3× → 3× → 2× → MNE | **398120** (S+) | **1670556** (S+) | 0s | 138/s | 49765/208820 | Swarm Clear |
| 2 | 3× → RVT → T45→ → CRT → 3× → 3× → 2× → MNE | **355082** (S+) | **1070378** (S+) | 0s | 177/s | 44385/133797 | Balanced |
| 3 | RIC → ARC → BNC→ → CRT → HVY → 3× → 3× → MNE | **354025** (S+) | **1485090** (S+) | 0s | 71/s | 44253/185636 | Swarm Clear |
| 4 | RIC → ARC → BNC→ → CRT → 3× → 3× → 2× → SOL | **349688** (S+) | **1100505** (S+) | 0s | 153/s | 43711/137563 | Swarm Clear |
| 5 | RIC → ARC → BNC→ → HVY → 3× → 3× → 2× → MNE | **346480** (S+) | **1453429** (S+) | 0s | 135/s | 43310/181679 | Swarm Clear |
| 6 | 3× → RVT → EXP→ → CRT → 3× → 3× → 2× → MNE | **343744** (S+) | **1162036** (S+) | 0s | 164/s | 42968/145255 | Swarm Clear |
| 7 | RIC → ARC → BNC→ → 3× → 3× → 2× → HOM → MNE | **343195** (S+) | **1035128** (S+) | 0s | 138/s | 42899/129391 | Balanced |
| 8 | RIC → ARC → BNC→ → CRT → DRF → 3× → 3× → MNE | **342564** (S+) | **2086917** (S+) | 0s | 68/s | 42821/260865 | Swarm Clear |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → DRF → MNE | **1061** (S) | **31655061** (S+) | 3s | 166/s | 133/3956883 | Swarm Clear |
| 2 | GLV → KIL→ → GLV → KIL→ → 3× → GLV → KIL→ → MNE | **1052** (S) | **29205007** (S+) | 3s | 443/s | 132/3650626 | Swarm Clear |
| 3 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → 3× → MNE | **1061** (S) | **28431059** (S+) | 3s | 412/s | 133/3553882 | Swarm Clear |
| 4 | GLV → KIL→ → GLV → KIL→ → 3× → GLV → KIL→ → GLV | **1052** (S) | **25365060** (S+) | 3s | 443/s | 132/3170633 | Swarm Clear |
| 5 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → PRC → MNE | **1066** (S) | **24916571** (S+) | 3s | 167/s | 133/3114571 | Swarm Clear |
| 6 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → FRK → MNE | **1066** (S) | **24692378** (S+) | 3s | 167/s | 133/3086547 | Swarm Clear |
| 7 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → 3× → GLV | **1061** (S) | **24557280** (S+) | 3s | 412/s | 133/3069660 | Swarm Clear |
| 8 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → 6× → MNE | **1057** (S) | **24135545** (S+) | 3s | 777/s | 132/3016943 | Swarm Clear |

## 7. Module Viability & Outlier Audit (Appearances in Top-60 ST / Top-60 Swarm)

> Outlier policy: Any module appearing in **`<= 3/120`** combined top builds is automatically flagged for re-evaluation unless explicitly documented as **Spatial / Hard-to-Measure** (geometry/tracking utility whose live value exceeds static DPS math). Modules at **`>= 48/60`** in either bracket are flagged as Dominant Staples.

| Module | Kind | Top-60 ST | Top-60 Swarm | Combined | Audit Status |
| --- | --- | ---: | ---: | ---: | --- |
| Rivet Bolt (`RVT`) | projectile | 18/60 | 2/60 | 20/120 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 2/60 | 7/60 | 9/120 | Swarm Specialist |
| Incendiary Flare (`FLR`) | projectile | 10/60 | 4/60 | 14/120 | Boss Specialist |
| Arc Spark (`ARC`) | projectile | 21/60 | 5/60 | 26/120 | Boss Specialist |
| Sawtooth Disc (`SAW`) | projectile | 0/60 | 1/60 | 1/120 | Spatial / Hard-to-Measure (Bounce-cascade specialist verified in Section 13 (RIC + SAW → BNC→ beats 5s non-bounce peers by +52% Swarm & cascades to 179k ST / 717k SW)) |
| Napalm Canister (`NAP`) | projectile | 2/60 | 1/60 | 3/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Gyro-Glaive (`GLV`) | projectile | 0/60 | 42/60 | 42/120 | Swarm Specialist |
| Clockwork Sky-Mine (`MNE`) | projectile | 27/60 | 24/60 | 51/120 | Healthy |
| Magneto-Snare (`VTX`) | projectile | 8/60 | 0/60 | 8/120 | Boss Specialist |
| Magma Mortar (`MGM`) | projectile | 1/60 | 4/60 | 5/120 | Swarm Specialist |
| Soul-Shard Lance (`SOL`) | projectile | 5/60 | 5/60 | 10/120 | Healthy |
| Heavy Shot (`HVY`) | modifier | 11/60 | 1/60 | 12/120 | Boss Specialist |
| Homing Seeker (`HOM`) | modifier | 7/60 | 0/60 | 7/120 | Boss Specialist |
| Piercing Tip (`PRC`) | modifier | 0/60 | 12/60 | 12/120 | Swarm Specialist |
| Ricochet Rim (`RIC`) | modifier | 19/60 | 0/60 | 19/120 | Boss Specialist |
| Rapid Fire (`RPD`) | modifier | 7/60 | 6/60 | 13/120 | Healthy |
| Deadeye Lens (`CRT`) | modifier | 27/60 | 1/60 | 28/120 | Boss Specialist |
| Sniper Choke (`CHK`) | modifier | 10/60 | 0/60 | 10/120 | Boss Specialist |
| Heavy Drift (`DRF`) | modifier | 3/60 | 6/60 | 9/120 | Swarm Specialist |
| Splitting Fork (`FRK`) | modifier | 4/60 | 21/60 | 25/120 | Swarm Specialist |
| Thermal Overpressure (`OVP`) | modifier | 2/60 | 0/60 | 2/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| Double Shot (`2×`) | multicast | 21/60 | 2/60 | 23/120 | Boss Specialist |
| Triple Fan (`3×`) | multicast | 38/60 | 21/60 | 59/120 | Boss Specialist |
| 6-Way Nova (`6×`) | multicast | 0/60 | 4/60 | 4/120 | Swarm Specialist |
| On Hit (`HIT→`) | trigger | 0/60 | 3/60 | 3/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| On Kill (`KIL→`) | trigger | 0/60 | 40/60 | 40/120 | Swarm Specialist |
| 0.45s Fuse (`T45→`) | trigger | 2/60 | 0/60 | 2/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| On Crit (`CRT→`) | trigger | 3/60 | 0/60 | 3/120 | **OUTLIER: Low Pick (Re-Evaluate!)** |
| On Expire (`EXP→`) | trigger | 10/60 | 0/60 | 10/120 | Boss Specialist |
| On Bounce (`BNC→`) | trigger | 19/60 | 0/60 | 19/120 | Boss Specialist |

## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)

> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Act 3 Lv 25 Swarm salvos (60 dmg / 1289 acc) and Act 3 Lv 30 Boss Heavy salvos (113 dmg / 1319 acc).

| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zero-Start Baseline (0 Cubes · 0 Relics) | 100+0 | 0% / 0% | **100** (D) | **100** (D) | **100** (D) | 99 | 0/0 Syn · 0 Plain | Baseline |
| Unactivated 9-Cube Synergy Grid (Ace iLvl 25 · 0/9 Active) | 292+168 | 46% / 27% | **1032** (B) | **765** (B) | **889** (B) | 478 | 0/9 Syn · 0 Plain | Balanced Defense |
| High-Output Plain Grid (9 Ace Plain iLvl 25 · 0 Relics) | 220+210 | 62% / 32% | **1193** (A) | **829** (B) | **994** (A) | 457 | 0/0 Syn · 9 Plain | Balanced Defense |
| Activated Hybrid Synergy Grid (9 Ace iLvl 25 · 9/9 Active) | 404+364 | 58% / 26% | **1923** (A) | **1366** (A) | **1621** (A) | 792 | 9/9 Syn · 0 Plain | Balanced Defense |
| Synergy Master Tri-Core (9 Ace iLvl 25 · TriCore + Aegis + Baffle) | 443+484 | 65% / 33% | **3319** (S) | **2515** (S) | **2889** (S) | 1200 | 9/9 Syn · 0 Plain | Balanced Defense |
| Pure Armor Ironclad (9 Ace ARM iLvl 25 · Bulwark + Baffle + Scarf) | 145+0 | 84% / 0% | **4075** (S) | **801** (B) | **1807** (A) | 321 | 9/9 Syn · 0 Plain | Swarm Tank |
| Evasion Ghostwing (6 EVA / 3 SHD Ace iLvl 25 · Ghostwing + Dynamo + Scarf) | 100+224 | 0% / 64% | **1385** (A) | **1325** (A) | **1355** (A) | 323 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Pure Shield Dynamo (9 Ace SHD iLvl 25 · Dynamo + Aegis + Siphon) | 100+1359 | 0% / 0% | **2973** (S) | **2868** (S) | **2920** (S) | 1200 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Hull Dreadnought (6 HUL / 3 ARM Ace iLvl 25 · Rivets + Baffle + Scarf) | 1415+0 | 69% / 0% | **5937** (S+) | **3289** (S+) | **4419** (S+) | 1891 | 9/9 Syn · 0 Plain | Swarm Tank |
| Endgame Legendary Synergy (9 Mythic iLvl 65 · TriCore + Aegis + Baffle) | 940+1107 | 82% / 53% | **17531** (S+) | **9845** (S+) | **13137** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |

## 9. 10× Item Level vs. Rarity Power Ladder (Milestones iLvl 1–70)

> Scaling rule: **+2.8% compounding per iLvl (~+32% per 10-level Act)** vs. **~24% per Rarity step** (Standard 1.00× / Brass-Forged 1.24× / Ace-Grade 1.54× / Sky Warden 1.66× / Legendary 1.82×). Every `iLvl (L+1)` strictly beats `iLvl L`, `iLvl 15 Ace` decisively beats `iLvl 25 Standard` (+17%), and every `iLvl (L+9)` (+28.2%) strictly beats `+1 Rarity` (+24%). Relics remain timeless (excluded from iLvl).

| Item Level | Standard (1.00×) | Brass-Forged (1.24×) | Ace-Grade (1.54×) | Legendary (1.92×) |
| --- | --- | --- | --- | --- |
| iLvl 1 | **1.00×** (16 dmg · 65 ARM) | **1.24×** (19.8 dmg · 81 ARM) | **1.54×** (24.6 dmg · 100 ARM) | **1.66×** (26.6 dmg · 108 ARM) | **1.82×** (29.1 dmg · 118 ARM) |
| iLvl 5 | **1.12×** (17.9 dmg · 73 ARM) | **1.38×** (22.2 dmg · 90 ARM) | **1.72×** (27.5 dmg · 112 ARM) | **1.85×** (29.7 dmg · 121 ARM) | **2.03×** (32.5 dmg · 132 ARM) |
| iLvl 10 | **1.28×** (20.5 dmg · 83 ARM) | **1.59×** (25.4 dmg · 103 ARM) | **1.97×** (31.6 dmg · 128 ARM) | **2.13×** (34.1 dmg · 138 ARM) | **2.33×** (37.3 dmg · 152 ARM) |
| iLvl 15 | **1.47×** (23.6 dmg · 96 ARM) | **1.83×** (29.2 dmg · 119 ARM) | **2.27×** (36.3 dmg · 147 ARM) | **2.44×** (39.1 dmg · 159 ARM) | **2.68×** (42.9 dmg · 174 ARM) |
| iLvl 20 | **1.69×** (27 dmg · 110 ARM) | **2.10×** (33.5 dmg · 136 ARM) | **2.60×** (41.6 dmg · 169 ARM) | **2.81×** (44.9 dmg · 182 ARM) | **3.08×** (49.2 dmg · 200 ARM) |
| iLvl 30 | **2.23×** (35.6 dmg · 145 ARM) | **2.76×** (44.2 dmg · 180 ARM) | **3.43×** (54.9 dmg · 223 ARM) | **3.70×** (59.2 dmg · 240 ARM) | **4.05×** (64.9 dmg · 264 ARM) |
| iLvl 40 | **2.94×** (47 dmg · 191 ARM) | **3.64×** (58.2 dmg · 237 ARM) | **4.52×** (72.3 dmg · 294 ARM) | **4.87×** (78 dmg · 317 ARM) | **5.34×** (85.5 dmg · 347 ARM) |
| iLvl 50 | **3.44×** (55.1 dmg · 224 ARM) | **4.27×** (68.3 dmg · 277 ARM) | **5.30×** (84.8 dmg · 344 ARM) | **5.71×** (91.4 dmg · 371 ARM) | **6.26×** (100.2 dmg · 407 ARM) |
| iLvl 60 | **4.03×** (64.5 dmg · 262 ARM) | **5.00×** (80 dmg · 325 ARM) | **6.21×** (99.4 dmg · 404 ARM) | **6.69×** (107.1 dmg · 435 ARM) | **7.34×** (117.4 dmg · 477 ARM) |
| iLvl 70 | **4.73×** (75.6 dmg · 307 ARM) | **5.86×** (93.8 dmg · 381 ARM) | **7.28×** (116.5 dmg · 473 ARM) | **7.85×** (125.5 dmg · 510 ARM) | **8.60×** (137.6 dmg · 559 ARM) |

## 10. Simulated 5-Wave Tight Loot Economy (10,000 Sorties)

> Modeled across Waves 1–4 (24 regular mobs + 2 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **1.94** (plus **0%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (24 kills) | 2.59% | 0.62 | 78.5% | 19.5% | 2% | 0% | Boss Tier |
| Elite Ace (2 kills) | 11.0% | 0.22 | 27.3% | 52.6% | 20.2% | 0% | Boss Tier |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 26.6% | 73.4% | 0% | Boss Tier |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.10 | 14.7% | 56.9% | 28.4% | 0% | Boss Tier |
| Boss Timeless Relic Roll | 0% | 0.00 | — | — | — | 100.0% | Timeless |

## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)

> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stage 1-1 | Tabby Scout (Act 1 Start) | **Lv 1** (drops iLvl 1) | 62 HP | 12 dmg / 410 acc | Starter 3s · Std iLvl 1 | **0.4s** (141 DPS) | **100 EHP** (0 cubes) |
| Stage 1-4 | Baron von Whiskers (Act 1 Boss) | **Lv 10** (drops iLvl 10) | 3156 HP | 45 dmg / 528 acc | Act 1 3s · Brass iLvl 7 | **17.3s** (182 DPS) | **167 EHP** (3 cubes) |
| Stage 2-4 | Arachne von Silk (Act 2 Boss) | **Lv 20** (drops iLvl 20) | 8659 HP | 74 dmg / 859 acc | Act 2 4s · Brass iLvl 17 | **16.3s** (531 DPS) | **237 EHP** (4 cubes) |
| Stage 3-4 | Ignis von Vulcan (Act 3 Boss) | **Lv 30** (drops iLvl 30) | 22040 HP | 121 dmg / 1375 acc | Act 3 5s · Ace iLvl 27 | **6.6s** (3322 DPS) | **1008 EHP** (6 cubes) |
| Stage 4-4 | Lord Purr-dition (Act 4 Boss) | **Lv 40** (drops iLvl 40) | 55927 HP | 185 dmg / 2352 acc | Act 4 6s · Ace iLvl 37 | **21.2s** (2634 DPS) | **1302 EHP** (7 cubes) |
| Stage 5-4 | Baron Mk.2 (Act 5 Boss) | **Lv 50** (drops iLvl 50) | 96195 HP | 221 dmg / 2584 acc | Act 5 8s · Leg iLvl 47 | **6.4s** (15047 DPS) | **4118 EHP** (9 cubes) |

## 12. Armored Enemy Benchmark (Act 3 Regular Intro & Endless Dark Armor Shells)

> Chance-based Armor Shells debut in **Act 3** strictly on regular mobs (`24%`, + scripted intro tutorial), expand to all classes in **Act 4** (`22–40%`), scale up in **Endless Dark** (`28–55%` mobs/elites, `100%` bosses & minibosses), and spawn on `100%` of combat hostiles during **Ironclad Plating** Bounties. Intact Armor grants `22%` DR; shattering triggers `3.5s` **Armor-Broken** (`+25%` dmg taken). Benchmarks: Act 3 Lv 25 Armored Regular (528 HP + 116 Armor, Brass iLvl 25), Dark Lv 55 Void Elite (13,216 HP + 3,700 Armor), and Dark Lv 55 Nyx (131,062 HP + 39,319 Armor) on Ace iLvl 55 Clockwork Rotary.

| Build | Dark Base ST DPS | Armor Bonus | Act 3 Reg Break / TTK | Dark Elite Break / TTK | Dark Boss Break / TTK | Effective Armored DPS |
| --- | ---: | ---: | --- | --- | --- | --- |
| Direct Brass Rivet (No Pierce) | 8,372 | **1.00×** | 0.1s / **0.39s** | 0.57s / **1.83s** | 6.02s / **20.8s** | **8,191** (+0% speed) |
| Piercing + Brass Hybrid (PRC+HVY) | 4,553 | **1.68×** | 0.1s / **0.53s** | 0.62s / **2.94s** | 6.6s / **34.51s** | **4,937** (+11% speed) |
| Full Armor-Cracker (PRC×2) | 2,698 | **3.28×** | 0.09s / **0.7s** | 0.54s / **4.56s** | 5.7s / **53.41s** | **3,190** (+20% speed) |
| Thermal Overpressure Fire (OVP) | 5,525 | **1.00×** | 0.13s / **0.48s** | 0.86s / **2.77s** | 9.12s / **31.97s** | **5,329** (+0% speed) |
| Pierce + Deadeye Lance (PRC+EYE) | 4,097 | **1.59×** | 0.11s / **0.61s** | 0.73s / **3.31s** | 7.73s / **38.84s** | **4,387** (+11% speed) |

## 13. Sawtooth + Ricochet + On-Bounce Cascade Stress Test

> Dedicated stress test for `Sawtooth Disc` paired with `Ricochet Rim` and `On Bounce` (including double-bounce cascades), tracking both DPS competitiveness against non-bounce staples and Overcharge projectile-rate saturation.

| Cascade Build | Single/Boss DPS | Swarm DPS | Proj/s | Overcharge Risk |
| --- | ---: | ---: | ---: | --- |
| 5s Baseline Non-Bounce (3× + HVY + RVT → HIT→ → MNE) | **8,004** (S+) | **15,172** (S+) | 19/s | None |
| 5s Sawtooth Bounce (SAW → BNC→ → MNE) | **1,676** (S+) | **4,307** (S+) | 6/s | None |
| 5s Ricochet Sawtooth (RIC + SAW → BNC→ → MNE) | **3,583** (S+) | **9,031** (S+) | 7/s | None |
| 5s Multicast Bounce (3× + RIC + SAW → BNC→ → MNE) | **8,594** (S+) | **23,079** (S+) | 19/s | None |
| 8s Double Bounce Cascade (3× + RIC + SAW → BNC→ → SAW → BNC→ → HVY + MNE) | **120,952** (S+) | **486,477** (S+) | 35/s | None |
| 8s Max Bounce Cascade (3× + RIC + SAW → BNC→ → 3× + SAW → BNC→ → MNE) | **179,404** (S+) | **717,258** (S+) | 90/s | None |
