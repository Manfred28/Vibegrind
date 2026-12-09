# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **15403ms** · Evaluated **10192** builds + **10,000** 5-wave loot sorties directly through the production compilers.

## Benchmark Enemy Level & HP Calibration
- **Stage 1-1 Tabby Scout (Lv 1)**: 62 HP
- **Stage 1-1 Calico Bomber (Lv 1)**: 118 HP
- **Swarm Pack Model (Lv 1)**: 5 enemies @ 87 avg HP
- **Stage 1-4 Boss — Baron von Whiskers (Lv 10)**: 3796 HP (**Single-Target** benchmark)
- **Stage 2-4 Boss — Dreadnought / Matriarch Tier (Lv 20)**: 8807 HP
- **Stage 5-4 Boss — Endgame Tier (Lv 50)**: 112749 HP

## 1. Automated Regression Invariants

| Status | Invariant | Details |
| --- | --- | --- |
| PASS | Parent -90% penalty inherits across Depth 0 → 1 → 2 | D0=0.1x (2 dmg), D1=0.098x (2 dmg), D2=0.1899x (3 dmg) |
| PASS | Parent multicast penalty (Twin 0.86×) inherits into On-Hit child | D0=0.86x (14 dmg), D1=0.8428x (20 dmg, expected 20) |
| PASS | Weapon chassis baseStats.damageMult (1.24×) does not double-compound | D0=20 (exp 20), D1=16 (exp 16), D2=10 (exp 10) |
| PASS | Trailing modifiers/triggers never wrap and add 0 cooldown overhead | Clean=16 dmg @ 0.19s vs Trailing=16 dmg @ 0.19s (unused: 1,2,3) |
| PASS | 1,000-sample weapon fuzzer: contiguous leading locks (0..k), never penultimate/last, +3/+4 iLvl bonus | 1,000 / 1,000 dropped weapons valid |
| PASS | Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers) | Blocks=1, P1=1x (16 dmg), P2=2x (20 dmg), Matches [P1+Trig+Multi+P2]=true |
| PASS | Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast | Blocks=1, Primary=2x Flak Canister, UnusedSlots=1 |
| PASS | Defense hard caps strictly < 100% & Tabled Boss Relics drop rate = 0% | MaxArm=90% (cap 90%), MaxEva=85% (cap 85%), BossRelic=0% (tabled) |
| PASS | PoE Evasion Entropy converges cleanly with zero unlucky hit streaks | Target=75.0% -> Observed=75.00%, MaxConsecutiveHits=1 |
| PASS | Activated Cube Synergies beat High-Output Plain (+25%+, A/S tier) & Plain beats Unactivated (+20%+) | Unact(0/9)=769 (B) < Plain(9H-O)=972 (A) < Active(9/9)=1489 (A) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=8.3 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |
| PASS | Item Level vs Rarity monotonicity: +9 iLvl (Campaign Lv 1–40) & +15 iLvl (Endless Dark Lv 41–90) > +1 Rarity across all 43 archetypes | 1880/1880 deterministic comparisons strictly monotonic (iLvl 1–84) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 11/11 Relics verified level-agnostic & Legendary |
| PASS | 10× Act/Tier Level ↔ iLvl coupling: W1–5=Lv 1–10, W6–10=Lv 11–20, W21–25=Lv 41–50 | Waves 1–25 verified (W1=Lv1, W5=Lv10, W6=Lv11, W10=Lv20, W25=Lv50) · 135/135 drops matched tier iLvl |
| PASS | 10,000-stage Campaign Loot Economy: ~1.8–2.4 drops/stage, 0% tabled Legendaries & 0% tabled Relics | Mob=2.58% (0 Leg), Elite=11.1% (0 Leg), Finale=1.09 (73.2% Ace, 0% Leg, 0% Relic), Total/Stage=1.93 |
| PASS | 10× Gear-Up Curve (2.32× HP / 1.58× Dmg / 1.37× iLvl per 10 Lv): iLvl 1 falls off by Act 3 while geared builds hold | Lv1 Tabby=0.42s, iLvl1 vs Lv21 Tabby=2.3s (Geared Lv27=0.23s), iLvl1 vs Lv41 Tabby=15s, Naked Lv30/50 Heavy=0.88/0.45 hits, Lv20 Boss=11.1s, Lv50 Boss=20.5s (Mitigated=15.2 hits) |
| PASS | All 11 Projectile Archetypes carry distinct signature mechanics & zone radius caps hold | RVT, FLK, FLR, ARC, SAW, NAP(92->96px), GLV(+25%), MNE(58px), VTX(58->60px), MRT(3 slag, +26% Scorch), SOL(+18% Sunder, 2 wisps) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=130/SW=348 (Swarm Clear), Nova+HVY+NAP ST=71/SW=296 vs 2×HVY+RVT ST=141 & 2×HVY+SAW ST=89 |
| PASS | Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag | Solo NAP=0.912s (1.10/s), Rapid+NAP=0.666s, Multi[ARC/NAP]=0.15s/0.882s (Fast=0.723s, Slow=1.026s), Trig[RVT→ARC vs RVT→NAP]=0.205s vs 0.496s |
| PASS | Smooth Weapon Slot Ladder: L1–10=3s, L15+=4s+, L25–30=5s, L45–50=7s, L61+ Standard=9s, Ten-Bore=10s, Pocket=5s | L10=3-3s, L15=4-4s, L22=4-5s, L25=5-5s, L45=7-7s, L65 Std max=9s (cap 9), TenBore=10s, Pocket=5s |
| PASS | Deadeye Lens + On-Crit synergy: 0% crit parent gains nothing; Deadeye+Rivet→Crit spikes cleanly | Arc(0%crit)→CRT→SAW=52 vs Bare Arc=89 · Deadeye+RVT→CRT→SAW=154 vs Deadeye+RVT=122 |
| PASS | Sniper Choke tightens Triple Fan Boss DPS (+15%+) without collapsing 6-Way Nova ring | Tri+RVT=110 -> Choke+Tri+RVT=164 ST DPS · Choke+Nova pattern=ring |
| PASS | Heavy Drift slows rounds, extends lifetime, and strictly obeys Napalm 115px cap | Speed 498->115, Life 0.88s->3.18s, Zone 115px (<=115px) |
| PASS | Splitting Fork spikes Swarm clear & Magneto-Snare/Sky-Mine caps hold (6 vortices / 18 mines) | Fork+RVT SW=263 vs Bare=96 · Nova+VTX ST=79/SW=202 · Caps=6/18 |
| PASS | On-Expire trigger amplifies Sky-Mine & Glaive payoffs while enforcing heavy trigger cast-time drag | MNE→EXP→FLK SW=216 vs Bare MNE=135 · GLV→EXP→ARC 0.496s vs NAP 0.787s |
| PASS | Outlier Rebalance: Choked Tri-Fan beats 6-Way Nova on Boss ST & buffed On-Hit rivals Fuse | Choke+Tri+SAW=122 > Nova+HVY+SAW=63 · RVT→HIT→SAW=127 vs RVT→FUSE→SAW=55 |
| PASS | Area-Level Defense Decay: 50% Lv1 Armor & Evasion smoothly drop across Area Lv 1→41 | EVA 410: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% · ARM 120: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% |
| PASS | Unified iLvl Slot Bands Across All Chassis Archetypes (L22=4–5s, L42=6–7s) with distinct frame DPS | All frames: L22=4-5s, L42=6-7s · 4s Bulldog ST=930 vs 4s Sopwith ST=808 |
| PASS | Endless Drop Density Normalization (W6+ throttled, W1–5 intact) & +15% Enemy Bullet Speed | Density[W1=1, W4=1, W6=0.56, W7=0.494, W12=0.37] · EndlessDiminish[1→0.44→0.14] · BulletSpd=1.15× |
| PASS | Strict Weapon iLvl Cap (<= monsterLevel) & Max-1 Wave Event per Stage (Act 1 clean, Act 2+ ~42%) | WeaponCapViolations=0/500 · Act1Events=0 · MaxEvents/Stage=1 · Act2–4 Stage Event Rate=41.2% |
| PASS | Canonical Act Sky Event Unlocks (Act 1 clean, Act 2+ & Endless Dark Gilded Baron-only) & 5-Wave/Event LOOT_FLOOD | A1=[] · A2–5=[treasure_cat] · Flood(3w:5c=true, 5ev=false, 6ev=true | 5wDark:5c=false, 6c=true) |
| PASS | Act 3 Signature Kit: Magma Mortar + Thermal Overpressure combo & Obsidian Core Mantle (+18% ARM/Hull) | Mortar SW=545 -> Thermal+MRT→EXP→NAP SW=2104 · OVP Burn +64%→+105% · Mantle ARM 302→356, Hull 193→228 |
| PASS | Act 3 Molten Core Biome (Lv 21–30, Boss Ignis) & Combo-Gated Act 1→4 Unlock Ladder | Act 3=molten_core (Lv 21–30, Boss=boss_ignis) · Unlocks A1=7 → A2=15 → A3=24 → A4=30/30 |
| PASS | Act 4 Signature Kit: Soul-Shard Lance + On-Bounce (cap 2) & Crimson Soul-Shard (Hull→ES +20% rate) | SAW ST=484 → RIC+SAW→BNC→EYE+SOL ST=1836 · 0-bounce RVT→BNC=637 <= Bare=770 · SoulShard Hull 100→85, ES 214→247 (11 relics) |
| PASS | Act 4 Ashen Sanctum (Lv 31–40, Boss Purr-dition) & Act 5+ 4-Biome Cycle (Mk.2) | A4=ashen_sanctum(Lv31–40,boss_purrdition) · Cycle: A5=twilight_airspace → A6=cinder_caverns → A7=molten_core → A8=ashen_sanctum |
| PASS | v1.7.0 Overhaul: Additive +Dmg% × Mult Penalties, Stackable Homing Cap, Diminishing Vortex, Loot Weights & Act Evaluator | HVY+HVY+2×=1.686× (exp 1.686×) · Homing=17°/34° · VTX=58→89px · AvgDrop W7.8%/M66.8%/C25.5% · Starter A1(C 0.72×)→A3(D 0.1×) |
| PASS | Zero-Dead-Slot Preset & Benchmark Integrity Audit (Act 1–6 Kits, Curated & Progression Builds) | 29/29 presets & benchmarks verified (0 unused slots, 0 warnings, 0 no-op triggers, 100% Act-unlocked & active cube synergies) |
| PASS | Targeted Drop Bias Focus, Act 2 Spider Lunge Buff & Stage 1-1 Tutorial Combo | ProjBias M88%/C8% (70% atk mods) · ModBias M88%/C8% (90% support) · DefBias C67% · SpiderLunge=40dmg · TutCombo=1blk/1trig |
| PASS | Intra-Act iLvl Variance & Boss Chase: higher stages lean higher, A1 Boss chase lands 15–19, weapons <= areaLevel | Act 3 Avg Module iLvl: 3-1=21.93 → 3-2=24.02 → 3-3=27.23 → 3-4=29.25 · A1 Boss Chase=189/400 in [15..19] (OOB=0) · WpnViolations=0 |
| PASS | ES-Unarmored Fix, Weapon+Projectile Drought, Stage Grading, Heavy Drift & Tortie/Gilded Tuning | ES0Arm=40/60hull vs ES2000Arm=40/20hull · WpnDrought=true · ProjDrought=true · A3-1(11s)<A3-4(23.5s) · DriftSpd=0.45/+75ms · GildedHP=520 |
| PASS | Rarity-First Power Curve (iLvl15 Ace > iLvl25 White), Shotgun Flak Range Tiers & Stage 1-2 Defense Pair | iLvl15Ace=2.27× > iLvl25Std=1.94× < iLvl25Brass=2.41× · Ranges: Flak=285px < Arc=634px < Rivet=1073px < Lance=1160px · Stage1-2PairSynergies=2/2 |
| PASS | Sawtooth Rebalance, Piercing Tip -4% Trade-off, On-Bounce Buff & Act 5+ Parity/Boss Cycling | SAW=16dmg/0.56×/P1/B2/1.75s · PRC=0.96× · BNC=0.94× · 4-4→5-1 HP: Imp(1971)<Tabby(2188), Purr(66047)<Baron5-1(70686)<Baron5-4(112749) · 5-2 Target=2950 (B) |
| PASS | v1.7.2 Ricochet Identity, Outlier Trims, Homing Buff, Stage-Scaled Kits & DPS_MODEL_DRIFT Flag | SAW_ramp=0.32 · BNC=0.94× · KIL=2.55× · SOL_wisp=0.3× · HOM=+10%Spd/+8%Crit · Kit4-1(Lv31/6c)→4-4(Lv40/7c) · DriftFlag=true |
| PASS | v1.8.0 Gilded Baron Bazaar Economy, Exponential Scrip Curve, Shelf Integrity, Act Escalation & 1-Weapon/Stage Cap | A1→A2=51%, A1→A4=13% · BuyPower[A2=25%, A3=25%, A4=25%] · HoarderA4=41% · WpnSlot=53% (viol=0) · Specials=88/500 · BaronActRate=94% (A1=0) · 2ndWpnCapViol=0 |
| PASS | v1.9.x The Endless Dark (D-1..D-50): 5 Waves, Lv 5 T2 Void Bosses, 1.68×/10Lv HP, Multicast iLvl & Void Roster | NyxHP Lv50=117223→Lv90=933793 · 5Waves=true · Lv5T2Boss=true · DS(L1=0.8716→L45=0.8959→L80=0.9047) · Dark±2OOB=0/0 · T2Fixed15-50=true · DevKits=true |
| PASS | Chance-Based Enemy Armor (Act 3 Regulars -> Dark), Ironclad Bounty, Piercing Shred, Thermal Overpressure & Ricochet Scaling | Act1-2=0/1200 · Act3Reg=24% (Spec=0/1200) · Act4Boss=34% · DarkElite=56% · IroncladBounty=300/300 (Cat=0) · PRC(shred 75%→234%, break 6.53s vs 8.65s) · RIC(life 1.06×→1.18×) · OVP(Flare +98% ST, Napalm +124% SW) |
| PASS | Sawtooth + Ricochet + On-Bounce Cascade Stress Test & Buffed Outlier Payoffs | SAW+RIC+BNC 5s(2589 ST / 6360 SW vs Peer 3766/6364) · 8sCascade=21145 ST (28/s) · 8sMax=24039 ST (70/s) · CritEng=4242 vs Exp=3077 · FireSW=8800 · VtxST=3496 · ForkSW=5561>HVY=2867 |
| PASS | v1.11.0+ Balance Pass: Sub-1.0× Multicast Ceiling, Choke Trim, Flak+Pierce Swarm & Decoupled Bounty HP/Atk Scaling | DS(0.86→0.9092) · TF(0.7→0.7688) · 3×+2×=0.6826× · CHK(1.6727×)<HVY(2.1533×) · FLK+PRC SW=1.61× · Bounty@D25(HP D:57/B:65/A:68/S:71/S+:81 · Atk B:65/S+:71, cap:106/96) |
| PASS | v1.12.0 Session 9 Itemization Rework: Chassis Scaling, 4-Axis DR, Calibration Lag & Pulse Relay/AoE Procs | Wpn+10/+20=+13.9%/+29.1% · Lock(+3/+4) · Stack(2+2=3,3+2=4) · Depth(1.266→0.9622→0.6836) · NoDblDip=true · Lag(A4=1,G=1,ED=0.55) · PulseNap=2003>Bare=1221 |
| PASS | v1.15.0 Session 12A Final Maw: Specialized Chassis Beam-Search Parity (iLvl 90), Max-1 Socket Punch, 4×4 Defense Caps & Shard Economy | Std9=155353(CHK → RVT → CRT→ → CRT → HVY → CHK → 3× → 2× → MNE) | Pocket5=142169(0.92×) · Thermal9=158393(1.02×) · Blast9=132061(0.85× ST/0.83× SW) · TenBore10=144857(0.93×) | Punch1/1=true | 4×4EHP=20059(3×3=3831, ARM=78%, EVA=39%) | Shards(M1=14,M10=53,M20=235) |

## 2. Automated Balance Alerts

- **Alert**: On-Kill underperforms On-Hit in 3-slot Swarm (475 vs 480 DPS) — consider buffing On-Kill payload multiplier.
- **Alert**: Spatial utility note: "Sawtooth Disc" appeared in 1/120 static top builds (hard to measure: Bounce-cascade specialist verified in Section 13 (RIC + SAW → BNC→ beats 5s non-bounce peers by +52% Swarm & cascades to 179k ST / 717k SW)).
- **Alert**: Spatial utility note: "Homing Seeker" appeared in 0/120 static top builds (hard to measure: Spatial retargeting & off-axis tracking uptime after pierce/bounce).
- **Alert**: Spatial utility note: "Ricochet Rim" appeared in 2/120 static top builds (hard to measure: Wall-bank arena geometry, multi-lane rebounds & gentle lifetime reach).
- **Alert**: Spatial utility note: "On Bounce" appeared in 0/120 static top builds (hard to measure: Bank-shot trigger placement & arena wall proximity variance).

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **146** (A) | **204** (B) | 26s | 9/s | 49/68 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **128** (A) | **273** (A) | 29.7s | 5/s | 43/91 | Balanced |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **64** (C) | **322** (S) | 59.3s | 4/s | 21/107 | Swarm Clear |
| Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial) | **159** (A) | **414** (S) | 23.9s | 2/s | 53/138 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **55** (C) | **55** (D) | 69s | 3/s | 18/18 | Boss / Single |
| Mid 4s (iLvl 25) · Homing + Tri-Fan + Arc | **681** (S+) | **1573** (S+) | 5.6s | 12/s | 170/393 | Balanced |
| Mid 5s (iLvl 45) · Heavy + Rivet → On-Hit → Twin + Flak | **2618** (S+) | **4323** (S+) | 1.4s | 9/s | 524/865 | Boss / Single |
| Mid 5s (iLvl 45) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **1781** (S+) | **8033** (S+) | 2.1s | 5/s | 356/1607 | Swarm Clear |
| Mid 5s (iLvl 45) · Pierce + Sawtooth → On-Kill → Nova + Flare | **543** (S+) | **18598** (S+) | 7s | 41/s | 109/3720 | Swarm Clear |
| Endgame 8s Boss (iLvl 65) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **10299** (S+) | **20027** (S+) | 0.4s | 8/s | 1287/2503 | Boss / Single |
| Endgame 8s Swarm (iLvl 65) · Rapid + Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **2860** (S+) | **269586** (S+) | 1.3s | 125/s | 358/33698 | Swarm Clear |
| Mid 4s (iLvl 25) · Deadeye + Rivet → On-Crit → Sawtooth (Crit Sniper) | **750** (S+) | **884** (S) | 5.1s | 5/s | 188/221 | Boss / Single |
| Mid 4s (iLvl 25) · Choke + Tri-Fan + Gyro-Glaive (Return Cut) | **1004** (S+) | **2038** (S+) | 3.8s | 6/s | 251/510 | Balanced |
| Mid 5s (iLvl 45) · Drift + Magneto-Snare → On-Expire → Twin + Sky-Mine | **3164** (S+) | **5567** (S+) | 1.2s | 4/s | 633/1113 | Balanced |
| Endgame 8s Stress (iLvl 65) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **5102** (S+) | **55112** (S+) | 0.7s | 291/s | 638/6889 | Swarm Clear |
| Act 4 Signature 6s (iLvl 37) · Deadeye + Sawtooth → On-Bounce → Twin + Soul-Shard Lance | **2400** (S+) | **4882** (S+) | 1.6s | 10/s | 400/814 | Balanced |
| Pinnacle 10s Boss (iLvl 65) · Deadeye + Choke + Tri + Rivet → Crit → Heavy + Twin + Glaive → Expire → Saw | **59981** (S+) | **103863** (S+) | 0.1s | 35/s | 5998/10386 | Boss / Single |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 6204 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | VTX → PLS→ → MNE | **230** (S) | **373** (S) | 16.5s | 7/s | 77/124 | Balanced |
| 2 | VTX → PLS→ → MGM | **220** (S) | **326** (S) | 17.3s | 7/s | 73/109 | Boss / Single |
| 3 | VTX → PLS→ → FLR | **212** (S) | **316** (S) | 17.9s | 8/s | 71/105 | Boss / Single |
| 4 | VTX → PLS→ → SOL | **211** (S) | **302** (A) | 18s | 7/s | 70/101 | Boss / Single |
| 5 | VTX → EXP→ → NAP | **210** (S) | **326** (S) | 18.1s | 3/s | 70/109 | Balanced |
| 6 | RVT → EXP→ → VTX | **209** (S) | **239** (A) | 18.2s | 6/s | 70/80 | Boss / Single |
| 7 | FLR → EXP→ → VTX | **206** (S) | **267** (A) | 18.4s | 5/s | 69/89 | Boss / Single |
| 8 | ARC → EXP→ → VTX | **206** (S) | **278** (A) | 18.4s | 6/s | 69/93 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PRC → FRK → ARC | **82** (B) | **518** (S+) | 46.3s | 4/s | 27/173 | Swarm Clear |
| 2 | GLV → HIT→ → MNE | **146** (A) | **480** (S+) | 26s | 8/s | 49/160 | Swarm Clear |
| 3 | MNE → KIL→ → NAP | **43** (D) | **475** (S+) | 88.3s | 2/s | 14/158 | Swarm Clear |
| 4 | 6× → FRK → MNE | **52** (D) | **475** (S+) | 73s | 9/s | 17/158 | Swarm Clear |
| 5 | RPD → FRK → ARC | **149** (A) | **472** (S+) | 25.5s | 8/s | 50/157 | Swarm Clear |
| 6 | GLV → HIT→ → GLV | **131** (A) | **471** (S+) | 29s | 8/s | 44/157 | Swarm Clear |
| 7 | 6× → FRK → SOL | **44** (D) | **467** (S+) | 86.3s | 11/s | 15/156 | Swarm Clear |
| 8 | GLV → KIL→ → NAP | **36** (D) | **462** (S+) | 105.4s | 2/s | 12/154 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 6× → ARC | **23** (D) | **115** (C) | 165s | 24/s | 8/38 | Swarm Clear |
| 2 | 6× → 6× → GLV | **25** (D) | **144** (B) | 151.8s | 15/s | 8/48 | Swarm Clear |
| 3 | 6× → 6× → SOL | **28** (D) | **125** (C) | 135.6s | 17/s | 9/42 | Swarm Clear |
| 4 | 6× → 6× → FLR | **29** (D) | **129** (C) | 130.9s | 20/s | 10/43 | Swarm Clear |
| 5 | 6× → 6× → MGM | **30** (D) | **133** (C) | 126.5s | 14/s | 10/44 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 45 · 2299 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CRT → RPD → CHK → OVP → FLR | **9887** (S+) | **11261** (S+) | 0.4s | 8/s | 1977/2252 | Boss / Single |
| 2 | CRT → HVY → RPD → OVP → FLR | **9598** (S+) | **11471** (S+) | 0.4s | 7/s | 1920/2294 | Boss / Single |
| 3 | CRT → RPD → CHK → 3× → RVT | **8879** (S+) | **8580** (S+) | 0.4s | 24/s | 1776/1716 | Boss / Single |
| 4 | CRT → RPD → CHK → 2× → RVT | **8822** (S+) | **8525** (S+) | 0.4s | 20/s | 1764/1705 | Boss / Single |
| 5 | VTX → PLS→ → CHK → 3× → MNE | **8680** (S+) | **16642** (S+) | 0.4s | 22/s | 1736/3328 | Balanced |
| 6 | VTX → PLS→ → CHK → 3× → MGM | **8219** (S+) | **13188** (S+) | 0.5s | 22/s | 1644/2638 | Boss / Single |
| 7 | RPD → CHK → CHK → 2× → RVT | **8089** (S+) | **7793** (S+) | 0.5s | 21/s | 1618/1559 | Boss / Single |
| 8 | RPD → CHK → CHK → 3× → RVT | **8077** (S+) | **7781** (S+) | 0.5s | 25/s | 1615/1556 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → GLV → KIL→ → MNE | **496** (S) | **92127** (S+) | 7.7s | 27/s | 99/18425 | Swarm Clear |
| 2 | GLV → KIL→ → GLV → KIL→ → GLV | **496** (S) | **83561** (S+) | 7.7s | 27/s | 99/16712 | Swarm Clear |
| 3 | GLV → KIL→ → GLV → KIL→ → MGM | **492** (S) | **78525** (S+) | 7.7s | 27/s | 98/15705 | Swarm Clear |
| 4 | GLV → KIL→ → GLV → KIL→ → FLK | **518** (S) | **70268** (S+) | 7.3s | 28/s | 104/14054 | Swarm Clear |
| 5 | GLV → KIL→ → 6× → DRF → MNE | **481** (S) | **70051** (S+) | 7.9s | 38/s | 96/14010 | Swarm Clear |
| 6 | GLV → KIL→ → 6× → FRK → MNE | **497** (S) | **64891** (S+) | 7.6s | 40/s | 99/12978 | Swarm Clear |
| 7 | GLV → KIL→ → DRF → 3× → MNE | **493** (S) | **63535** (S+) | 7.7s | 21/s | 99/12707 | Swarm Clear |
| 8 | GLV → KIL→ → GLV → KIL→ → FLR | **526** (S+) | **62329** (S+) | 7.2s | 29/s | 105/12466 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 65 · 1672 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | ARC → EXP→ → CRT → HVY → HVY → CHK → 3× → MNE | **83051** (S+) | **158436** (S+) | 0s | 13/s | 10381/19805 | Boss / Single |
| 2 | CRT → RVT → CRT→ → CRT → HVY → CHK → 3× → MNE | **78352** (S+) | **147267** (S+) | 0s | 11/s | 9794/18408 | Boss / Single |
| 3 | ARC → EXP→ → CRT → HVY → HVY → CHK → 3× → SOL | **76995** (S+) | **108598** (S+) | 0s | 15/s | 9624/13575 | Boss / Single |
| 4 | ARC → EXP→ → CRT → HVY → HVY → CHK → 3× → MGM | **74646** (S+) | **109693** (S+) | 0.1s | 13/s | 9331/13712 | Boss / Single |
| 5 | CHK → RVT → CRT→ → CRT → HVY → CHK → 3× → MNE | **73683** (S+) | **138051** (S+) | 0.1s | 10/s | 9210/17256 | Boss / Single |
| 6 | CRT → RVT → CRT→ → CRT → HVY → CHK → 3× → SOL | **73021** (S+) | **101040** (S+) | 0.1s | 12/s | 9128/12630 | Boss / Single |
| 7 | CRT → RVT → CRT→ → CRT → HVY → CHK → 3× → MGM | **70258** (S+) | **101745** (S+) | 0.1s | 11/s | 8782/12718 | Boss / Single |
| 8 | ARC → EXP→ → CRT → HVY → HVY → CHK → 2× → MNE | **69423** (S+) | **132420** (S+) | 0.1s | 10/s | 8678/16553 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → 6× → CRT → DRF → PRC → FRK → MNE | **1123** (S) | **1363660** (S+) | 3.4s | 35/s | 140/170458 | Swarm Clear |
| 2 | GLV → KIL→ → MGM → KIL→ → 6× → HVY → OVP → MNE | **1136** (S) | **1363604** (S+) | 3.3s | 41/s | 142/170451 | Swarm Clear |
| 3 | GLV → KIL→ → MGM → KIL→ → 6× → DRF → OVP → MNE | **1127** (S) | **1353428** (S+) | 3.4s | 41/s | 141/169179 | Swarm Clear |
| 4 | GLV → KIL→ → 6× → CRT → HVY → PRC → FRK → MNE | **1147** (S) | **1262104** (S+) | 3.3s | 36/s | 143/157763 | Swarm Clear |
| 5 | GLV → KIL→ → CRT → DRF → PRC → FRK → 3× → MNE | **1151** (S) | **1233861** (S+) | 3.3s | 19/s | 144/154233 | Swarm Clear |
| 6 | GLV → KIL→ → 6× → DRF → PRC → CHK → FRK → MNE | **1127** (S) | **1229750** (S+) | 3.4s | 35/s | 141/153719 | Swarm Clear |
| 7 | GLV → KIL→ → MGM → KIL→ → HVY → OVP → 3× → MNE | **1149** (S) | **1220366** (S+) | 3.3s | 25/s | 144/152546 | Swarm Clear |
| 8 | GLV → KIL→ → MGM → KIL→ → DRF → OVP → 3× → MNE | **1138** (S) | **1208875** (S+) | 3.3s | 24/s | 142/151109 | Swarm Clear |

## 7. Module Viability & Outlier Audit (Appearances in Top-60 ST / Top-60 Swarm)

> Outlier policy: Any module appearing in **`<= 3/120`** combined top builds is automatically flagged for re-evaluation unless explicitly documented as **Spatial / Hard-to-Measure** (geometry/tracking utility whose live value exceeds static DPS math). Modules at **`>= 48/60`** in either bracket are flagged as Dominant Staples.

| Module | Kind | Top-60 ST | Top-60 Swarm | Combined | Audit Status |
| --- | --- | ---: | ---: | ---: | --- |
| Rivet Bolt (`RVT`) | projectile | 21/60 | 1/60 | 22/120 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 2/60 | 3/60 | 5/120 | Healthy |
| Incendiary Flare (`FLR`) | projectile | 8/60 | 4/60 | 12/120 | Boss Specialist |
| Arc Spark (`ARC`) | projectile | 14/60 | 3/60 | 17/120 | Boss Specialist |
| Sawtooth Disc (`SAW`) | projectile | 0/60 | 1/60 | 1/120 | Spatial / Hard-to-Measure (Bounce-cascade specialist verified in Section 13 (RIC + SAW → BNC→ beats 5s non-bounce peers by +52% Swarm & cascades to 179k ST / 717k SW)) |
| Napalm Canister (`NAP`) | projectile | 6/60 | 6/60 | 12/120 | Healthy |
| Gyro-Glaive (`GLV`) | projectile | 3/60 | 43/60 | 46/120 | Swarm Specialist |
| Clockwork Sky-Mine (`MNE`) | projectile | 14/60 | 35/60 | 49/120 | Swarm Specialist |
| Magneto-Snare (`VTX`) | projectile | 20/60 | 0/60 | 20/120 | Boss Specialist |
| Magma Mortar (`MGM`) | projectile | 6/60 | 11/60 | 17/120 | Swarm Specialist |
| Soul-Shard Lance (`SOL`) | projectile | 8/60 | 4/60 | 12/120 | Boss Specialist |
| Heavy Shot (`HVY`) | modifier | 24/60 | 7/60 | 31/120 | Boss Specialist |
| Homing Seeker (`HOM`) | modifier | 0/60 | 0/60 | 0/120 | Spatial / Hard-to-Measure (Spatial retargeting & off-axis tracking uptime after pierce/bounce) |
| Piercing Tip (`PRC`) | modifier | 0/60 | 15/60 | 15/120 | Swarm Specialist |
| Ricochet Rim (`RIC`) | modifier | 0/60 | 2/60 | 2/120 | Spatial / Hard-to-Measure (Wall-bank arena geometry, multi-lane rebounds & gentle lifetime reach) |
| Rapid Fire (`RPD`) | modifier | 16/60 | 3/60 | 19/120 | Boss Specialist |
| Deadeye Lens (`CRT`) | modifier | 31/60 | 9/60 | 40/120 | Boss Specialist |
| Sniper Choke (`CHK`) | modifier | 37/60 | 3/60 | 40/120 | Boss Specialist |
| Heavy Drift (`DRF`) | modifier | 2/60 | 20/60 | 22/120 | Swarm Specialist |
| Splitting Fork (`FRK`) | modifier | 0/60 | 35/60 | 35/120 | Swarm Specialist |
| Thermal Overpressure (`OVP`) | modifier | 5/60 | 8/60 | 13/120 | Swarm Specialist |
| Double Shot (`2×`) | multicast | 8/60 | 0/60 | 8/120 | Boss Specialist |
| Triple Fan (`3×`) | multicast | 30/60 | 8/60 | 38/120 | Boss Specialist |
| 6-Way Nova (`6×`) | multicast | 0/60 | 25/60 | 25/120 | Swarm Specialist |
| On Hit (`HIT→`) | trigger | 5/60 | 3/60 | 8/120 | Boss Specialist |
| On Kill (`KIL→`) | trigger | 0/60 | 44/60 | 44/120 | Swarm Specialist |
| Pulse Relay (`PLS→`) | trigger | 10/60 | 0/60 | 10/120 | Boss Specialist |
| On Crit (`CRT→`) | trigger | 11/60 | 0/60 | 11/120 | Boss Specialist |
| On Expire (`EXP→`) | trigger | 16/60 | 0/60 | 16/120 | Boss Specialist |
| On Bounce (`BNC→`) | trigger | 0/60 | 0/60 | 0/120 | Spatial / Hard-to-Measure (Bank-shot trigger placement & arena wall proximity variance) |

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

> Modeled across Waves 1–4 (24 regular mobs + 2 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **1.93** (plus **0%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (24 kills) | 2.58% | 0.62 | 78.3% | 19.9% | 1.7% | 0% | Boss Tier |
| Elite Ace (2 kills) | 11.1% | 0.22 | 29.5% | 52.8% | 17.7% | 0% | Boss Tier |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 26.8% | 73.2% | 0% | Boss Tier |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.09 | 14.7% | 58.6% | 26.7% | 0% | Boss Tier |
| Boss Timeless Relic Roll | 0% | 0.00 | — | — | — | 100.0% | Timeless |

## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)

> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stage 1-1 | Tabby Scout (Act 1 Start) | **Lv 1** (drops iLvl 1) | 62 HP | 12 dmg / 410 acc | Starter 3s · Std iLvl 1 | **0.4s** (146 DPS) | **100 EHP** (0 cubes) |
| Stage 1-4 | Baron von Whiskers (Act 1 Boss) | **Lv 10** (drops iLvl 10) | 3796 HP | 45 dmg / 528 acc | Act 1 3s · Brass iLvl 7 | **20.9s** (182 DPS) | **167 EHP** (3 cubes) |
| Stage 2-4 | Arachne von Silk (Act 2 Boss) | **Lv 20** (drops iLvl 20) | 10292 HP | 74 dmg / 859 acc | Act 2 4s · Brass iLvl 17 | **19.0s** (542 DPS) | **237 EHP** (4 cubes) |
| Stage 3-4 | Ignis von Vulcan (Act 3 Boss) | **Lv 30** (drops iLvl 30) | 26173 HP | 121 dmg / 1375 acc | Act 3 5s · Ace iLvl 27 | **12.3s** (2120 DPS) | **1008 EHP** (6 cubes) |
| Stage 4-4 | Lord Purr-dition (Act 4 Boss) | **Lv 40** (drops iLvl 40) | 66047 HP | 185 dmg / 2352 acc | Act 4 6s · Ace iLvl 37 | **27.5s** (2400 DPS) | **1302 EHP** (7 cubes) |
| Stage 5-4 | Baron Mk.2 (Act 5 Boss) | **Lv 50** (drops iLvl 50) | 112749 HP | 221 dmg / 2584 acc | Act 5 8s · Leg iLvl 47 | **20.5s** (5511 DPS) | **4118 EHP** (9 cubes) |

## 12. Armored Enemy Benchmark (Act 3 Regular Intro & Endless Dark Armor Shells)

> Chance-based Armor Shells debut in **Act 3** strictly on regular mobs (`24%`, + scripted intro tutorial), expand to all classes in **Act 4** (`22–40%`), scale up in **Endless Dark** (`28–55%` mobs/elites, `100%` bosses & minibosses), and spawn on `100%` of combat hostiles during **Ironclad Plating** Bounties. Intact Armor grants `22%` DR; shattering triggers `3.5s` **Armor-Broken** (`+25%` dmg taken). Benchmarks: Act 3 Lv 25 Armored Regular (528 HP + 116 Armor, Brass iLvl 25), Dark Lv 55 Void Elite (13,216 HP + 3,700 Armor), and Dark Lv 55 Nyx (151,939 HP + 45,582 Armor) on Ace iLvl 55 Clockwork Rotary.

| Build | Dark Base ST DPS | Armor Bonus | Act 3 Reg Break / TTK | Dark Elite Break / TTK | Dark Boss Break / TTK | Effective Armored DPS |
| --- | ---: | ---: | --- | --- | --- | --- |
| Direct Brass Rivet (No Pierce) | 6,167 | **1.00×** | 0.12s / **0.45s** | 0.77s / **2.48s** | 9.48s / **33.24s** | **5,943** (+0% speed) |
| Piercing + Brass Hybrid (PRC+HVY) | 4,023 | **1.77×** | 0.11s / **0.61s** | 0.67s / **3.29s** | 8.19s / **45.09s** | **4,381** (+12% speed) |
| Full Armor-Cracker (PRC×2) | 2,501 | **3.28×** | 0.1s / **0.79s** | 0.58s / **4.99s** | 7.13s / **67.01s** | **2,948** (+19% speed) |
| Thermal Overpressure Fire (OVP) | 5,456 | **1.00×** | 0.13s / **0.51s** | 0.87s / **2.81s** | 10.71s / **37.68s** | **5,242** (+0% speed) |
| Pierce + Deadeye Lance (PRC+EYE) | 2,914 | **1.87×** | 0.14s / **0.82s** | 0.87s / **4.53s** | 10.71s / **61.97s** | **3,187** (+13% speed) |

## 13. Sawtooth + Ricochet + On-Bounce Cascade Stress Test

> Dedicated stress test for `Sawtooth Disc` paired with `Ricochet Rim` and `On Bounce` (including double-bounce cascades), tracking both DPS competitiveness against non-bounce staples and Overcharge projectile-rate saturation.

| Cascade Build | Single/Boss DPS | Swarm DPS | Proj/s | Overcharge Risk |
| --- | ---: | ---: | ---: | --- |
| 5s Baseline Non-Bounce (3× + HVY + RVT → HIT→ → MNE) | **3,766** (S+) | **6,364** (S+) | 18/s | None |
| 5s Sawtooth Bounce (SAW → BNC→ → MNE) | **1,186** (S+) | **2,244** (S+) | 5/s | None |
| 5s Ricochet Sawtooth (RIC + SAW → BNC→ → MNE) | **1,520** (S+) | **3,181** (S+) | 5/s | None |
| 5s Multicast Bounce (3× + RIC + SAW → BNC→ → MNE) | **2,589** (S+) | **6,360** (S+) | 13/s | None |
| 8s Double Bounce Cascade (3× + RIC + SAW → BNC→ → SAW → BNC→ → HVY + MNE) | **21,145** (S+) | **49,683** (S+) | 28/s | None |
| 8s Max Bounce Cascade (3× + RIC + SAW → BNC→ → 3× + SAW → BNC→ → MNE) | **24,039** (S+) | **58,366** (S+) | 70/s | None |

## 14. Session 9 Theorycraft & Exploit Audits

### 14A. Mixed-iLvl Exploit Audit (`iLvl 75` Ace Projectile + `iLvl 15` Standard Supports vs. Full `iLvl 75` Ace)

| Build Archetype | Full iLvl 75 ST | Exploit Mix ST | ST DPS Retained | Swarm Retained |
| --- | ---: | ---: | ---: | ---: |
| 2× Double Shot + Choke + Rapid + Rivet | 20,155 | 2,630 | **13%** | 13% |
| Tri-Fan + Double Shot + Choke + Deadeye + Rivet | 15,749 | 2,155 | **14%** | 14% |
| Deadeye + Rivet → On-Crit → Heavy + Vortex | 20,119 | 4,522 | **22%** | 21% |
| Ricochet + Sawtooth → On-Bounce → Heavy + Mine | 6,371 | 2,314 | **36%** | 33% |
| Rapid ×2 + Heavy + Arc Spark | 8,916 | 3,654 | **41%** | 41% |

### 14B. Weapon Chassis Upgrade Relevance (`Endless Dark Lv 50 → 60 → 70` · Ace 6-Slot Spark-Coil)

| Upgrade Scenario (Baseline: All iLvl 50) | ST DPS | Delta vs. All-50 |
| --- | ---: | ---: |
| Baseline (Weapon 50 · Proj 50 · Supports 50) | 5,681 | 0.0% |
| **Weapon Chassis +10 iLvl** (60 / 50 / 50) | 6,472 | **+13.9%** |
| **Weapon Chassis +20 iLvl** (70 / 50 / 50) | 7,334 | **+29.1%** |
| Projectile +10 iLvl (50 / 60 / 50) | 6,655 | +17.1% |
| Supports +10 iLvl (50 / 50 / 60) | 6,006 | +5.7% |
| Full Rig +10 iLvl (60 / 60 / 60) | 8,009 | +41.0% |

### 14C. Endless Dark S-Tier / S++ vs. B-Tier Ratio & Unupgraded Depth Reach

> North Star: S-tier builds should land around **`1.8×–2.4×` B-tier DPS** and clear **`~4–6` depths ahead**, never steamrolling `10+` depths unupgraded.

| Depth & Slot Band | B-Tier Kit (DPS · Tier · Reach) | S-Tier Build (DPS · Tier · Ratio · Reach) | S++ Meta-Breaker (DPS · Tier · Ratio · Reach) |
| --- | --- | --- | --- |
| **D-1** (Lv 41, 6s) | 3,157 (B, +6d) | 7,293 (S, **2.31× B**, +17d) | 9,426 (S+, **2.99× B**, +22d) |
| **D-15** (Lv 55, 7s) | 5,186 (B, +2d) | 13,873 (S, **2.68× B**, +16d) | 1,953 (C, **0.38× B**, +0d) |
| **D-30** (Lv 70, 8s) | 11,006 (B, +1d) | 39,657 (S, **3.60× B**, +20d) | 5,623 (C, **0.51× B**, +0d) |
| **D-45** (Lv 85, 8s) | 18,502 (C, +0d) | 67,098 (S, **3.63× B**, +5d) | 9,499 (C, **0.51× B**, +0d) |

### 14D. Multi-Stat Stacking Elasticity (Ace iLvl 60 · 8-Slot Clockwork Rotary)

| Stacking Axis | Base (`RVT`) | 1× Stack | 2× Stack | 3× Stack |
| --- | ---: | ---: | ---: | ---: |
| Additive % Dmg (`Heavy Shot`) | 1,857 | 3,227 (1.74×) | 4,198 (1.30× step, 2.26× tot) | 4,927 (1.17× step, 2.65× tot) |
| Attack Speed (`Rapid Fire`) | 1,857 | 2,939 (1.58×) | 2,939 (1.00× step, 1.58× tot) | 2,939 (1.00× step, 1.58× tot) |
| Multicast (`Double Shot` + Choke) | 1,857 | 5,334 (2.87×) | 6,371 (1.19× step, 3.43× tot) | 5,871 (0.92× step, 3.16× tot) |
| Crit Scaling (`Deadeye Lens`) | 1,857 | 3,229 (1.74×) | 3,607 (1.12× step, 1.94× tot) | 3,427 (0.95× step, 1.85× tot) |
| Trigger Depth (`On-Hit` Chain) | 1,857 | 3,502 (1.89×) | 5,323 (1.52× step, 2.87× tot) | 6,559 (1.23× step, 3.53× tot) |
