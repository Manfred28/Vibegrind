# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **2179ms** · Evaluated **9411** builds + **10,000** 5-wave loot sorties directly through the production compilers.

## Benchmark Enemy Level & HP Calibration
- **Stage 1-1 Tabby Scout (Lv 1)**: 62 HP
- **Stage 1-1 Calico Bomber (Lv 1)**: 118 HP
- **Swarm Pack Model (Lv 1)**: 5 enemies @ 87 avg HP
- **Stage 1-4 Boss — Baron von Whiskers (Lv 10)**: 3156 HP (**Single-Target** benchmark)
- **Stage 2-4 Boss — Dreadnought / Matriarch Tier (Lv 20)**: 7323 HP
- **Stage 5-4 Boss — Endgame Tier (Lv 50)**: 87033 HP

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
| PASS | Item Level vs Rarity monotonicity: +9 iLvl (Campaign Lv 1–40) & +15 iLvl (Endless Dark Lv 41–90) > +1 Rarity across all 43 archetypes | 1410/1410 deterministic comparisons strictly monotonic (iLvl 1–84) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 11/11 Relics verified level-agnostic & Legendary |
| PASS | 10× Act/Tier Level ↔ iLvl coupling: W1–5=Lv 1–10, W6–10=Lv 11–20, W21–25=Lv 41–50 | Waves 1–25 verified (W1=Lv1, W5=Lv10, W6=Lv11, W10=Lv20, W25=Lv50) · 135/135 drops matched tier iLvl |
| PASS | 10,000-stage Campaign Loot Economy: ~1.8–2.4 drops/stage, 0% tabled Legendaries & 0% tabled Relics | Mob=2.59% (0 Leg), Elite=10.9% (0 Leg), Finale=1.09 (71.8% Ace, 0% Leg, 0% Relic), Total/Stage=1.93 |
| PASS | 10× Gear-Up Curve (2.32× HP / 1.58× Dmg / 1.37× iLvl per 10 Lv): iLvl 1 falls off by Act 3 while geared builds hold | Lv1 Tabby=0.44s, iLvl1 vs Lv21 Tabby=2.4s (Geared Lv27=0.14s), iLvl1 vs Lv41 Tabby=15.4s, Naked Lv30/50 Heavy=0.88/0.45 hits, Lv20 Boss=6.9s, Lv50 Boss=6.5s (Mitigated=15.2 hits) |
| PASS | All 11 Projectile Archetypes carry distinct signature mechanics & zone radius caps hold | RVT, FLK, FLR, ARC, SAW, NAP(92->96px), GLV(+25%), MNE(58px), VTX(58->60px), MRT(3 slag, +22% Scorch), SOL(+18% Sunder, 2 wisps) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=96/SW=242 (Swarm Clear), Nova+HVY+NAP ST=44/SW=174 vs 2×HVY+RVT ST=127 & 2×HVY+SAW ST=82 |
| PASS | Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag | Solo NAP=0.999s (1.00/s), Rapid+NAP=0.741s, Multi[ARC/NAP]=0.15s/0.969s (Fast=0.794s, Slow=1.126s), Trig[RVT→ARC vs RVT→NAP]=0.205s vs 0.474s |
| PASS | Smooth Weapon Slot Ladder: L1–10=3s, L15+=4s+, L21–24=4–5s, L25–30=5s, L45–50=7s, L61+ reaches 9–10s | L10=3-3s, L15=4-4s, L22=4-5s, L25=5-5s, L45=7-7s, L65 Leg max=10s (cap 10) |
| PASS | Deadeye Lens + On-Crit synergy: 0% crit parent gains nothing; Deadeye+Rivet→Crit spikes cleanly | Arc(0%crit)→CRT→SAW=56 vs Bare Arc=89 · Deadeye+RVT→CRT→SAW=170 vs Deadeye+RVT=122 |
| PASS | Sniper Choke tightens Triple Fan Boss DPS (+15%+) without collapsing 6-Way Nova ring | Tri+RVT=110 -> Choke+Tri+RVT=158 ST DPS · Choke+Nova pattern=ring |
| PASS | Heavy Drift slows rounds, extends lifetime, and strictly obeys Napalm 115px cap | Speed 500->115, Life 0.88s->3.25s, Zone 115px (<=115px) |
| PASS | Splitting Fork spikes Swarm clear & Magneto-Snare/Sky-Mine caps hold (6 vortices / 18 mines) | Fork+RVT SW=176 vs Bare=96 · Nova+VTX ST=43/SW=112 · Caps=6/18 |
| PASS | On-Expire trigger amplifies Sky-Mine & Glaive payoffs while enforcing heavy trigger cast-time drag | MNE→EXP→FLK SW=210 vs Bare MNE=135 · GLV→EXP→ARC 0.496s vs NAP 0.765s |
| PASS | Outlier Rebalance: Choked Tri-Fan beats 6-Way Nova on Boss ST & buffed On-Hit rivals Fuse | Choke+Tri+SAW=119 > Nova+HVY+SAW=47 · RVT→HIT→SAW=126 vs RVT→FUSE→SAW=133 |
| PASS | Area-Level Defense Decay: 50% Lv1 Armor & Evasion smoothly drop across Area Lv 1→41 | EVA 410: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% · ARM 120: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% |
| PASS | Unified iLvl Slot Bands Across All Chassis Archetypes (L22=4–5s, L42=6–7s) with distinct frame DPS | All frames: L22=4-5s, L42=6-7s · 4s Bulldog ST=1391 vs 4s Sopwith ST=1198 |
| PASS | Endless Drop Density Normalization (W6+ throttled, W1–5 intact) & +15% Enemy Bullet Speed | Density[W1=1, W4=1, W6=0.56, W7=0.494, W12=0.37] · EndlessDiminish[1→0.44→0.14] · BulletSpd=1.15× |
| PASS | Strict Weapon iLvl Cap (<= monsterLevel) & Max-1 Wave Event per Stage (Act 1 clean, Act 2+ ~42%) | WeaponCapViolations=0/500 · Act1Events=0 · MaxEvents/Stage=1 · Act2–4 Stage Event Rate=41.9% |
| PASS | Canonical Act Sky Event Unlocks (Act 1 clean, Acts 2–4 Baron-only, Act 5+ full pool) & Event-Aware LOOT_FLOOD | A1=[] · A2–4=[treasure_cat] · A5=5 events · Flood(5 clean=true, 5 ev=false, 6 ev=true) |
| PASS | Act 3 Signature Kit: Magma Mortar + Thermal Overpressure combo & Obsidian Core Mantle (+18% ARM/Hull) | Mortar SW=340 -> Thermal+MRT→EXP→NAP SW=1442 · OVP Burn +30%→+49% · Mantle ARM 302→356, Hull 193→228 |
| PASS | Act 3 Molten Core Biome (Lv 21–30, Boss Ignis) & Combo-Gated Act 1→4 Unlock Ladder | Act 3=molten_core (Lv 21–30, Boss=boss_ignis) · Unlocks A1=7 → A2=15 → A3=24 → A4=30/30 |
| PASS | Act 4 Signature Kit: Soul-Shard Lance + On-Bounce (cap 2) & Crimson Soul-Shard (Hull→ES +20% rate) | SAW ST=458 → RIC+SAW→BNC→EYE+SOL ST=3347 · 0-bounce RVT→BNC=625 <= Bare=729 · SoulShard Hull 100→85, ES 214→247 (11 relics) |
| PASS | Act 4 Ashen Sanctum (Lv 31–40, Boss Purr-dition) & Act 5+ 4-Biome Cycle (Mk.2) | A4=ashen_sanctum(Lv31–40,boss_purrdition) · Cycle: A5=twilight_airspace → A6=cinder_caverns → A7=molten_core → A8=ashen_sanctum |
| PASS | v1.7.0 Overhaul: Additive +Dmg% × Mult Penalties, Stackable Homing Cap, Diminishing Vortex, Loot Weights & Act Evaluator | HVY+HVY+2×=1.568× (exp 1.568×) · Homing=22°/44° · VTX=58→89px · AvgDrop W7.8%/M66.8%/C25.5% · Starter A1(C 0.87×)→A3(D 0.12×) |
| PASS | Zero-Dead-Slot Preset & Benchmark Integrity Audit (Act 1–6 Kits, Curated & Progression Builds) | 29/29 presets & benchmarks verified (0 unused slots, 0 warnings, 0 no-op triggers, 100% Act-unlocked & active cube synergies) |
| PASS | Targeted Drop Bias Focus, Act 2 Spider Lunge Buff & Stage 1-1 Tutorial Combo | ProjBias M88%/C8% (72% atk mods) · ModBias M88%/C8% (94% support) · DefBias C67% · SpiderLunge=40dmg · TutCombo=1blk/1trig |
| PASS | Intra-Act iLvl Variance & Boss Chase: higher stages lean higher, A1 Boss chase lands 15–19, weapons <= areaLevel | Act 3 Avg Module iLvl: 3-1=21.92 → 3-2=24.06 → 3-3=27.21 → 3-4=29.29 · A1 Boss Chase=178/400 in [15..19] (OOB=0) · WpnViolations=0 |
| PASS | ES-Unarmored Fix, Weapon+Projectile Drought, Stage Grading, Heavy Drift & Tortie/Gilded Tuning | ES0Arm=40/60hull vs ES2000Arm=40/20hull · WpnDrought=true · ProjDrought=true · A3-1(10.8s)<A3-4(22.9s) · DriftSpd=0.45/+75ms · GildedHP=520 |
| PASS | Rarity-First Power Curve (iLvl15 Ace > iLvl25 White), Shotgun Flak Range Tiers & Stage 1-2 Defense Pair | iLvl15Ace=2.27× > iLvl25Std=1.94× < iLvl25Brass=2.41× · Ranges: Flak=285px < Arc=634px < Rivet=1073px < Lance=1160px · Stage1-2PairSynergies=2/2 |
| PASS | Sawtooth Rebalance, Piercing Tip -4% Trade-off, On-Bounce Buff & Act 5+ Parity/Boss Cycling | SAW=16dmg/0.56×/P1/B2/1.75s · PRC=0.96× · BNC=1.32× · 4-4→5-1 HP: Imp(1971)<Tabby(2166), Purr(55927)<Baron5-1(59707)<Baron5-4(87033) · 5-2 Target=2418 (A) |
| PASS | v1.7.2 Ricochet Identity, Outlier Trims, Homing Buff, Stage-Scaled Kits & DPS_MODEL_DRIFT Flag | SAW_ramp=0.32 · BNC=1.32× · KIL=2.15× · SOL_wisp=0.3× · HOM=+10%Spd/+8%Crit · Kit4-1(Lv31/6c)→4-4(Lv40/7c) · DriftFlag=true |
| PASS | v1.8.0 Gilded Baron Bazaar Economy, Exponential Scrip Curve, Shelf Integrity, Act Escalation & 1-Weapon/Stage Cap | A1→A2=51%, A1→A4=13% · BuyPower[A2=25%, A3=25%, A4=25%] · HoarderA4=41% · WpnSlot=51% (viol=0) · Specials=85/500 · BaronActRate=94% (A1=0) · 2ndWpnCapViol=0 |
| PASS | v1.9.0 The Endless Dark (D-1..D-50 · Lv 41–90): Gentler Scaling, ±2 Drops, Fixed D-15+ T2 Packs & Void Roster | NyxHP Lv50=91486→Lv90=488348 · T2HP=5375/4799 · Dark±2OOB=0/0 · T2Fixed15-50=true · VoidReg=true · Handoff=true · DevKits=true |

## 2. Automated Balance Alerts

- **Alert**: On-Kill underperforms On-Hit in 3-slot Swarm (347 vs 467 DPS) — consider buffing On-Kill payload multiplier.
- **Alert**: 44 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → 6× → RVT (796/s).
- **Alert**: Unused module alert: "Homing Seeker" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "Double Shot" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "On Bounce" appeared in 0 / 120 top Single-Target & Swarm builds.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **141** (A) | **195** (B) | 22.4s | 9/s | 47/65 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **111** (B) | **237** (A) | 28.4s | 5/s | 37/79 | Balanced |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **66** (C) | **298** (A) | 47.8s | 4/s | 22/99 | Swarm Clear |
| Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial) | **113** (B) | **279** (A) | 27.9s | 2/s | 38/93 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **133** (A) | **158** (B) | 23.7s | 6/s | 44/53 | Boss / Single |
| Mid 4s (iLvl 25) · Homing + Tri-Fan + Arc | **650** (S+) | **1493** (S+) | 4.9s | 12/s | 163/373 | Balanced |
| Mid 5s (iLvl 45) · Heavy + Rivet → On-Hit → Twin + Flak | **3910** (S+) | **7262** (S+) | 0.8s | 9/s | 782/1452 | Balanced |
| Mid 5s (iLvl 45) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **1202** (S+) | **7588** (S+) | 2.6s | 5/s | 240/1518 | Swarm Clear |
| Mid 5s (iLvl 45) · Pierce + Sawtooth → On-Kill → Nova + Flare | **492** (S) | **20017** (S+) | 6.4s | 65/s | 98/4003 | Swarm Clear |
| Endgame 8s Boss (iLvl 65) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **24455** (S+) | **55729** (S+) | 0.1s | 9/s | 3057/6966 | Balanced |
| Endgame 8s Swarm (iLvl 65) · Rapid + Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **2471** (S+) | **348107** (S+) | 1.3s | 250/s | 309/43513 | Swarm Clear |
| Mid 4s (iLvl 25) · Deadeye + Rivet → On-Crit → Sawtooth (Crit Sniper) | **904** (S+) | **1079** (S) | 3.5s | 6/s | 226/270 | Boss / Single |
| Mid 4s (iLvl 25) · Choke + Tri-Fan + Gyro-Glaive (Return Cut) | **757** (S+) | **1575** (S+) | 4.2s | 6/s | 189/394 | Balanced |
| Mid 5s (iLvl 45) · Drift + Magneto-Snare → On-Expire → Twin + Sky-Mine | **3197** (S+) | **6158** (S+) | 1s | 4/s | 639/1232 | Balanced |
| Endgame 8s Stress (iLvl 65) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **3449** (S+) | **37616** (S+) | 0.9s | 270/s | 431/4702 | Swarm Clear |
| Act 4 Signature 6s (iLvl 37) · Deadeye + Sawtooth → On-Bounce → Twin + Soul-Shard Lance | **2196** (S+) | **5634** (S+) | 1.4s | 9/s | 366/939 | Balanced |
| Pinnacle 10s Boss (iLvl 65) · Deadeye + Choke + Tri + Rivet → Crit → Heavy + Twin + Glaive → Expire → Saw | **229434** (S+) | **345828** (S+) | 0s | 38/s | 22943/34583 | Boss / Single |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 6204 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | RPD → RPD → FLR | **196** (S) | **309** (A) | 16.1s | 8/s | 65/103 | Balanced |
| 2 | CRT → RPD → RVT | **190** (S) | **190** (B) | 16.6s | 7/s | 63/63 | Boss / Single |
| 3 | RVT → EXP→ → FLR | **187** (S) | **243** (A) | 16.9s | 8/s | 62/81 | Boss / Single |
| 4 | ARC → EXP→ → FLR | **185** (S) | **300** (A) | 17.1s | 8/s | 62/100 | Balanced |
| 5 | RVT → EXP→ → MNE | **182** (S) | **287** (A) | 17.3s | 6/s | 61/96 | Balanced |
| 6 | HVY → RPD → RVT | **182** (S) | **182** (B) | 17.3s | 7/s | 61/61 | Boss / Single |
| 7 | ARC → EXP→ → MNE | **181** (S) | **332** (S) | 17.4s | 6/s | 60/111 | Balanced |
| 8 | RPD → CHK → RVT | **180** (S) | **180** (B) | 17.5s | 8/s | 60/60 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → HIT→ → MNE | **140** (A) | **467** (S+) | 22.5s | 8/s | 47/156 | Swarm Clear |
| 2 | GLV → HIT→ → GLV | **121** (A) | **446** (S) | 26.1s | 8/s | 40/149 | Swarm Clear |
| 3 | PRC → RPD → ARC | **111** (B) | **428** (S) | 28.4s | 7/s | 37/143 | Swarm Clear |
| 4 | PRC → 3× → MNE | **99** (B) | **427** (S) | 31.9s | 5/s | 33/142 | Swarm Clear |
| 5 | GLV → HIT→ → FLK | **121** (A) | **396** (S) | 26.1s | 9/s | 40/132 | Swarm Clear |
| 6 | 3× → 3× → MNE | **140** (A) | **393** (S) | 22.5s | 14/s | 47/131 | Swarm Clear |
| 7 | PRC → FRK → MNE | **69** (C) | **379** (S) | 45.7s | 2/s | 23/126 | Swarm Clear |
| 8 | 3× → 3× → FLK | **129** (A) | **376** (S) | 24.5s | 18/s | 43/125 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 6× → NAP | **13** (D) | **50** (D) | 242.8s | 13/s | 4/17 | Swarm Clear |
| 2 | 6× → 6× → VTX | **16** (D) | **43** (D) | 197.3s | 20/s | 5/14 | Swarm Clear |
| 3 | 6× → 6× → MGM | **17** (D) | **71** (D) | 185.6s | 19/s | 6/24 | Swarm Clear |
| 4 | 6× → 6× → FLR | **19** (D) | **80** (D) | 166.1s | 27/s | 6/27 | Swarm Clear |
| 5 | 6× → PRC → MGM | **19** (D) | **140** (B) | 166.1s | 8/s | 6/47 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 45 · 1650 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CRT → CRT → HVY → RPD → ARC | **9236** (S+) | **16992** (S+) | 0.3s | 10/s | 1847/3398 | Balanced |
| 2 | CRT → CRT → HVY → RPD → FLR | **8951** (S+) | **9833** (S+) | 0.4s | 7/s | 1790/1967 | Boss / Single |
| 3 | CRT → CRT → HVY → RPD → RVT | **8898** (S+) | **8898** (S+) | 0.4s | 10/s | 1780/1780 | Boss / Single |
| 4 | ARC → EXP→ → CRT → HVY → MNE | **8809** (S+) | **17016** (S+) | 0.4s | 9/s | 1762/3403 | Balanced |
| 5 | HVY → ARC → EXP→ → HVY → MNE | **8750** (S+) | **16860** (S+) | 0.4s | 8/s | 1750/3372 | Balanced |
| 6 | HVY → ARC → EXP→ → CRT → MNE | **8659** (S+) | **16682** (S+) | 0.4s | 8/s | 1732/3336 | Balanced |
| 7 | HVY → RVT → EXP→ → HVY → MNE | **8646** (S+) | **15770** (S+) | 0.4s | 8/s | 1729/3154 | Balanced |
| 8 | ARC → EXP→ → CRT → CRT → MNE | **8642** (S+) | **16693** (S+) | 0.4s | 9/s | 1728/3339 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → GLV → KIL→ → MNE | **461** (S) | **211999** (S+) | 6.8s | 43/s | 92/42400 | Swarm Clear |
| 2 | GLV → KIL→ → GLV → KIL→ → GLV | **461** (S) | **187764** (S+) | 6.8s | 43/s | 92/37553 | Swarm Clear |
| 3 | PRC → ARC → KIL→ → PRC → MNE | **485** (S) | **173589** (S+) | 6.5s | 25/s | 97/34718 | Swarm Clear |
| 4 | PRC → RVT → KIL→ → PRC → MNE | **532** (S+) | **167039** (S+) | 5.9s | 24/s | 106/33408 | Swarm Clear |
| 5 | GLV → KIL→ → DRF → PRC → MNE | **465** (S) | **163470** (S+) | 6.8s | 11/s | 93/32694 | Swarm Clear |
| 6 | GLV → KIL→ → GLV → KIL→ → FLK | **475** (S) | **156008** (S+) | 6.6s | 44/s | 95/31202 | Swarm Clear |
| 7 | GLV → KIL→ → HVY → PRC → MNE | **475** (S) | **148537** (S+) | 6.6s | 11/s | 95/29707 | Swarm Clear |
| 8 | GLV → KIL→ → CRT → PRC → MNE | **480** (S) | **145246** (S+) | 6.6s | 11/s | 96/29049 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 65 · 1540 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | HVY → ARC → EXP→ → CRT → CRT → HVY → OVP → MNE | **208296** (S+) | **432070** (S+) | 0s | 8/s | 26037/54009 | Balanced |
| 2 | CRT → HVY → RVT → CRT→ → CRT → CRT → HVY → MNE | **207541** (S+) | **405571** (S+) | 0s | 7/s | 25943/50696 | Boss / Single |
| 3 | HVY → ARC → EXP→ → CRT → CRT → HVY → 3× → MNE | **205943** (S+) | **458258** (S+) | 0s | 14/s | 25743/57282 | Balanced |
| 4 | HVY → RVT → EXP→ → CRT → CRT → HVY → OVP → MNE | **203295** (S+) | **419220** (S+) | 0s | 7/s | 25412/52403 | Balanced |
| 5 | HVY → RVT → EXP→ → CRT → CRT → HVY → 3× → MNE | **201178** (S+) | **445214** (S+) | 0s | 14/s | 25147/55652 | Balanced |
| 6 | HVY → ARC → EXP→ → CRT → CRT → HVY → HVY → MNE | **192459** (S+) | **382133** (S+) | 0s | 7/s | 24057/47767 | Balanced |
| 7 | HVY → RVT → EXP→ → CRT → CRT → HVY → HVY → MNE | **187898** (S+) | **370648** (S+) | 0s | 7/s | 23487/46331 | Balanced |
| 8 | HVY → ARC → EXP→ → CRT → CRT → CHK → 3× → MNE | **182541** (S+) | **350543** (S+) | 0s | 15/s | 22818/43818 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → PRC → MNE | **1150** (S) | **52881619** (S+) | 2.7s | 167/s | 144/6610202 | Swarm Clear |
| 2 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → PRC → FLK | **1163** (S) | **30458028** (S+) | 2.7s | 169/s | 145/3807254 | Swarm Clear |
| 3 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → DRF → MNE | **1147** (S) | **29781448** (S+) | 2.8s | 167/s | 143/3722681 | Swarm Clear |
| 4 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → HVY → MNE | **1150** (S) | **25415994** (S+) | 2.7s | 167/s | 144/3176999 | Swarm Clear |
| 5 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → PRC → MGM | **1145** (S) | **25350158** (S+) | 2.8s | 167/s | 143/3168770 | Swarm Clear |
| 6 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → CRT → MNE | **1152** (S) | **24823057** (S+) | 2.7s | 168/s | 144/3102882 | Swarm Clear |
| 7 | GLV → KIL→ → GLV → KIL→ → SOL → KIL→ → PRC → MNE | **1176** (S) | **24274730** (S+) | 2.7s | 96/s | 147/3034341 | Swarm Clear |
| 8 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → PRC → ARC | **1173** (S) | **23359146** (S+) | 2.7s | 171/s | 147/2919893 | Swarm Clear |

## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)

| Module | Kind | Top-60 ST | Top-60 Swarm | Status |
| --- | --- | --- | --- | --- |
| Rivet Bolt (`RVT`) | projectile | 30/60 | 2/60 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 2/60 | 8/60 | Swarm Specialist |
| Incendiary Flare (`FLR`) | projectile | 10/60 | 4/60 | Boss Specialist |
| Arc Spark (`ARC`) | projectile | 26/60 | 8/60 | Boss Specialist |
| Sawtooth Disc (`SAW`) | projectile | 0/60 | 1/60 | Swarm Specialist |
| Napalm Canister (`NAP`) | projectile | 0/60 | 1/60 | Swarm Specialist |
| Gyro-Glaive (`GLV`) | projectile | 0/60 | 40/60 | Swarm Specialist |
| Clockwork Sky-Mine (`MNE`) | projectile | 29/60 | 31/60 | Healthy |
| Magneto-Snare (`VTX`) | projectile | 1/60 | 0/60 | Boss Specialist |
| Magma Mortar (`MGM`) | projectile | 0/60 | 2/60 | Swarm Specialist |
| Soul-Shard Lance (`SOL`) | projectile | 8/60 | 4/60 | Boss Specialist |
| Heavy Shot (`HVY`) | modifier | 39/60 | 5/60 | Boss Specialist |
| Homing Seeker (`HOM`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Piercing Tip (`PRC`) | modifier | 0/60 | 34/60 | Swarm Specialist |
| Ricochet Rim (`RIC`) | modifier | 1/60 | 0/60 | Boss Specialist |
| Rapid Fire (`RPD`) | modifier | 14/60 | 2/60 | Boss Specialist |
| Deadeye Lens (`CRT`) | modifier | 38/60 | 4/60 | Boss Specialist |
| Sniper Choke (`CHK`) | modifier | 6/60 | 2/60 | Boss Specialist |
| Heavy Drift (`DRF`) | modifier | 2/60 | 4/60 | Swarm Specialist |
| Splitting Fork (`FRK`) | modifier | 0/60 | 3/60 | Swarm Specialist |
| Thermal Overpressure (`OVP`) | modifier | 9/60 | 2/60 | Boss Specialist |
| Double Shot (`2×`) | multicast | 0/60 | 0/60 | Unused (Buff/Rework) |
| Triple Fan (`3×`) | multicast | 8/60 | 8/60 | Healthy |
| 6-Way Nova (`6×`) | multicast | 0/60 | 1/60 | Swarm Specialist |
| On Hit (`HIT→`) | trigger | 0/60 | 6/60 | Swarm Specialist |
| On Kill (`KIL→`) | trigger | 0/60 | 41/60 | Swarm Specialist |
| 0.45s Fuse (`T45→`) | trigger | 5/60 | 0/60 | Boss Specialist |
| On Crit (`CRT→`) | trigger | 8/60 | 0/60 | Boss Specialist |
| On Expire (`EXP→`) | trigger | 33/60 | 0/60 | Boss Specialist |
| On Bounce (`BNC→`) | trigger | 0/60 | 0/60 | Unused (Buff/Rework) |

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
| Endgame Legendary Synergy (9 Mythic iLvl 65 · TriCore + Aegis + Baffle) | 984+1166 | 82% / 55% | **18870** (S+) | **10785** (S+) | **14266** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |

## 9. 10× Item Level vs. Rarity Power Ladder (Milestones iLvl 1–70)

> Scaling rule: **+2.8% compounding per iLvl (~+32% per 10-level Act)** vs. **~24% per Rarity step** (Standard 1.00× / Brass-Forged 1.24× / Ace-Grade 1.54× / Legendary 1.92×). Every `iLvl (L+1)` strictly beats `iLvl L`, `iLvl 15 Ace` decisively beats `iLvl 25 Standard` (+17%), and every `iLvl (L+9)` (+28.2%) strictly beats `+1 Rarity` (+24%). Relics remain timeless (excluded from iLvl).

| Item Level | Standard (1.00×) | Brass-Forged (1.24×) | Ace-Grade (1.54×) | Legendary (1.92×) |
| --- | --- | --- | --- | --- |
| iLvl 1 | **1.00×** (16 dmg · 65 ARM) | **1.24×** (19.8 dmg · 81 ARM) | **1.54×** (24.6 dmg · 100 ARM) | **1.92×** (30.7 dmg · 125 ARM) |
| iLvl 5 | **1.12×** (17.9 dmg · 73 ARM) | **1.38×** (22.2 dmg · 90 ARM) | **1.72×** (27.5 dmg · 112 ARM) | **2.14×** (34.3 dmg · 139 ARM) |
| iLvl 10 | **1.28×** (20.5 dmg · 83 ARM) | **1.59×** (25.4 dmg · 103 ARM) | **1.97×** (31.6 dmg · 128 ARM) | **2.46×** (39.4 dmg · 160 ARM) |
| iLvl 15 | **1.47×** (23.6 dmg · 96 ARM) | **1.83×** (29.2 dmg · 119 ARM) | **2.27×** (36.3 dmg · 147 ARM) | **2.83×** (45.2 dmg · 184 ARM) |
| iLvl 20 | **1.69×** (27 dmg · 110 ARM) | **2.10×** (33.5 dmg · 136 ARM) | **2.60×** (41.6 dmg · 169 ARM) | **3.24×** (51.9 dmg · 211 ARM) |
| iLvl 30 | **2.23×** (35.6 dmg · 145 ARM) | **2.76×** (44.2 dmg · 180 ARM) | **3.43×** (54.9 dmg · 223 ARM) | **4.28×** (68.4 dmg · 278 ARM) |
| iLvl 40 | **2.94×** (47 dmg · 191 ARM) | **3.64×** (58.2 dmg · 237 ARM) | **4.52×** (72.3 dmg · 294 ARM) | **5.64×** (90.2 dmg · 366 ARM) |
| iLvl 50 | **3.44×** (55.1 dmg · 224 ARM) | **4.27×** (68.3 dmg · 277 ARM) | **5.30×** (84.8 dmg · 344 ARM) | **6.61×** (105.7 dmg · 429 ARM) |
| iLvl 60 | **4.03×** (64.5 dmg · 262 ARM) | **5.00×** (80 dmg · 325 ARM) | **6.21×** (99.4 dmg · 404 ARM) | **7.74×** (123.9 dmg · 503 ARM) |
| iLvl 70 | **4.73×** (75.6 dmg · 307 ARM) | **5.86×** (93.8 dmg · 381 ARM) | **7.28×** (116.5 dmg · 473 ARM) | **9.07×** (145.2 dmg · 590 ARM) |

## 10. Simulated 5-Wave Tight Loot Economy (10,000 Sorties)

> Modeled across Waves 1–4 (24 regular mobs + 2 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **1.93** (plus **0%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (24 kills) | 2.59% | 0.62 | 76.6% | 21.2% | 2.2% | 0% | Boss Tier |
| Elite Ace (2 kills) | 10.9% | 0.22 | 28.6% | 53.8% | 17.6% | 0% | Boss Tier |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 28.2% | 71.8% | 0% | Boss Tier |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.09 | 14% | 57% | 29% | 0% | Boss Tier |
| Boss Timeless Relic Roll | 0% | 0.00 | — | — | — | 100.0% | Timeless |

## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)

> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stage 1-1 | Tabby Scout (Act 1 Start) | **Lv 1** (drops iLvl 1) | 62 HP | 12 dmg / 410 acc | Starter 3s · Std iLvl 1 | **0.4s** (141 DPS) | **100 EHP** (0 cubes) |
| Stage 1-4 | Baron von Whiskers (Act 1 Boss) | **Lv 10** (drops iLvl 10) | 3156 HP | 45 dmg / 528 acc | Act 1 3s · Brass iLvl 7 | **17.3s** (182 DPS) | **167 EHP** (3 cubes) |
| Stage 2-4 | Arachne von Silk (Act 2 Boss) | **Lv 20** (drops iLvl 20) | 8659 HP | 74 dmg / 859 acc | Act 2 4s · Brass iLvl 17 | **18.7s** (462 DPS) | **237 EHP** (4 cubes) |
| Stage 3-4 | Ignis von Vulcan (Act 3 Boss) | **Lv 30** (drops iLvl 30) | 22040 HP | 121 dmg / 1375 acc | Act 3 5s · Ace iLvl 27 | **12.2s** (1811 DPS) | **1008 EHP** (6 cubes) |
| Stage 4-4 | Lord Purr-dition (Act 4 Boss) | **Lv 40** (drops iLvl 40) | 55927 HP | 185 dmg / 2352 acc | Act 4 6s · Ace iLvl 37 | **25.5s** (2196 DPS) | **1302 EHP** (7 cubes) |
| Stage 5-4 | Baron Mk.2 (Act 5 Boss) | **Lv 50** (drops iLvl 50) | 87033 HP | 221 dmg / 2584 acc | Act 5 8s · Leg iLvl 47 | **6.5s** (13309 DPS) | **4408 EHP** (9 cubes) |
