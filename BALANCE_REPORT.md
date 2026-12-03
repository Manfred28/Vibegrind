# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **2303ms** · Evaluated **9411** builds + **10,000** 5-wave loot sorties directly through the production compilers.

## Benchmark Enemy Level & HP Calibration
- **Stage 1-1 Tabby Scout (Lv 1)**: 62 HP
- **Stage 1-1 Calico Bomber (Lv 1)**: 118 HP
- **Swarm Pack Model (Lv 1)**: 5 enemies @ 87 avg HP
- **Stage 1-4 Boss — Baron von Whiskers (Lv 10)**: 3156 HP (**Single-Target** benchmark)
- **Stage 2-4 Boss — Dreadnought / Matriarch Tier (Lv 20)**: 7323 HP
- **Stage 5-4 Boss — Endgame Tier (Lv 50)**: 145197 HP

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
| PASS | Activated Cube Synergies beat High-Output Plain (+25%+, A/S tier) & Plain beats Unactivated (+20%+) | Unact(0/9)=762 (B) < Plain(9H-O)=937 (B) < Active(9/9)=1438 (A) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=7.1 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |
| PASS | 10× Item Level vs Rarity monotonicity: iLvl(L+9, R) > iLvl(L, R+1) > iLvl(L, R) & iLvl(L+1) > iLvl(L) across all 43 archetypes | 1269/1269 deterministic comparisons strictly monotonic (iLvl 1–60) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 11/11 Relics verified level-agnostic & Legendary |
| PASS | 10× Act/Tier Level ↔ iLvl coupling: W1–5=Lv 1–10, W6–10=Lv 11–20, W21–25=Lv 41–50 | Waves 1–25 verified (W1=Lv1, W5=Lv10, W6=Lv11, W10=Lv20, W25=Lv50) · 135/135 drops matched tier iLvl |
| PASS | 10,000-stage Campaign Loot Economy: ~1.8–2.4 drops/stage, 0% tabled Legendaries & 0% tabled Relics | Mob=2.19% (0 Leg), Elite=9.7% (0 Leg), Finale=1.08 (71.8% Ace, 0% Leg, 0% Relic), Total/Stage=1.80 |
| PASS | 10× Gear-Up Curve (2.32× HP / 1.58× Dmg / 1.37× iLvl per 10 Lv): iLvl 1 falls off by Act 3 while geared builds hold | Lv1 Tabby=0.44s, iLvl1 vs Lv21 Tabby=2.4s (Geared Lv27=0.14s), iLvl1 vs Lv41 Tabby=15.6s, Naked Lv30/50 Heavy=0.88/0.35 hits, Lv20 Boss=6.9s, Lv50 Boss=9.2s (Mitigated=11.9 hits) |
| PASS | All 11 Projectile Archetypes carry distinct signature mechanics & zone radius caps hold | RVT, FLK, FLR, ARC, SAW, NAP(92->96px), GLV(+25%), MNE(50px), VTX(58->60px), MRT(3 slag, +22% Scorch), SOL(+18% Sunder, 2 wisps) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=96/SW=242 (Swarm Clear), Nova+HVY+NAP ST=44/SW=174 vs 2×HVY+RVT ST=127 & 2×HVY+SAW ST=82 |
| PASS | Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag | Solo NAP=0.999s (1.00/s), Rapid+NAP=0.741s, Multi[ARC/NAP]=0.15s/0.969s (Fast=0.794s, Slow=1.126s), Trig[RVT→ARC vs RVT→NAP]=0.205s vs 0.474s |
| PASS | Strict 10× Act-Band Weapon Slot Ladder: L1–10=3s, L21–30=4–5s, L41–50=6–7s, L61+ Pinnacle reaches 9–10s | L10=3-3s, L25=4-5s, L45=6-7s, L65 Leg max=10s (cap 10) |
| PASS | Deadeye Lens + On-Crit synergy: 0% crit parent gains nothing; Deadeye+Rivet→Crit spikes cleanly | Arc(0%crit)→CRT→SAW=56 vs Bare Arc=89 · Deadeye+RVT→CRT→SAW=170 vs Deadeye+RVT=122 |
| PASS | Sniper Choke tightens Triple Fan Boss DPS (+15%+) without collapsing 6-Way Nova ring | Tri+RVT=110 -> Choke+Tri+RVT=158 ST DPS · Choke+Nova pattern=ring |
| PASS | Heavy Drift slows rounds, extends lifetime, and strictly obeys Napalm 115px cap | Speed 500->115, Life 0.88s->3.25s, Zone 115px (<=115px) |
| PASS | Splitting Fork spikes Swarm clear & Magneto-Snare/Sky-Mine caps hold (6 vortices / 18 mines) | Fork+RVT SW=176 vs Bare=96 · Nova+VTX ST=43/SW=112 · Caps=6/18 |
| PASS | On-Expire trigger amplifies Sky-Mine & Glaive payoffs while enforcing heavy trigger cast-time drag | MNE→EXP→FLK SW=178 vs Bare MNE=97 · GLV→EXP→ARC 0.496s vs NAP 0.765s |
| PASS | Outlier Rebalance: Choked Tri-Fan beats 6-Way Nova on Boss ST & buffed On-Hit rivals Fuse | Choke+Tri+SAW=119 > Nova+HVY+SAW=47 · RVT→HIT→SAW=126 vs RVT→FUSE→SAW=133 |
| PASS | Area-Level Defense Decay: 50% Lv1 Armor & Evasion smoothly drop across Area Lv 1→41 | EVA 420: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% · ARM 140: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% |
| PASS | Unified iLvl Slot Bands Across All Chassis Archetypes (L25=4–5s, L45=6–7s) with distinct frame DPS | All frames: L25=4-5s, L45=6-7s · 4s Bulldog ST=1391 vs 4s Sopwith ST=1198 |
| PASS | Endless Drop Density Normalization (W6+ throttled, W1–5 intact) & +15% Enemy Bullet Speed | Density[W1=1, W4=1, W6=0.56, W7=0.494, W12=0.37] · EndlessDiminish[1→0.44→0.14] · BulletSpd=1.15× |
| PASS | Strict Weapon iLvl Cap (<= monsterLevel) & Max-1 Wave Event per Stage (Act 1 clean, Act 2+ ~42%) | WeaponCapViolations=0/500 · Act1Events=0 · MaxEvents/Stage=1 · Act2–4 Stage Event Rate=42.9% |
| PASS | Canonical Act Sky Event Unlocks (Act 2 Baron-only, Hold/Ace/Flak Act 3, Swarm Act 4+) & Event-Aware LOOT_FLOOD | A1=[] · A2=[treasure_cat] · A3=[treasure_cat,hold_the_line,ace_squadron,flak_barrage] · Flood(5 clean=true, 5 ev=false, 6 ev=true) |
| PASS | Act 3 Signature Kit: Magma Mortar + Thermal Overpressure combo & Obsidian Core Mantle (+18% ARM/Hull) | Mortar SW=340 -> Thermal+MRT→EXP→NAP SW=1442 · OVP Burn +30%→+49% · Mantle ARM 302→356, Hull 193→228 |
| PASS | Act 3 Molten Core Biome (Lv 21–30, Boss Ignis) & Combo-Gated Act 1→4 Unlock Ladder | Act 3=molten_core (Lv 21–30, Boss=boss_ignis) · Unlocks A1=7 → A2=15 → A3=24 → A4=30/30 |
| PASS | Act 4 Signature Kit: Soul-Shard Lance + On-Bounce (cap 2) & Crimson Soul-Shard (Hull→ES +20% rate) | SAW ST=458 → RIC+SAW→BNC→EYE+SOL ST=3347 · 0-bounce RVT→BNC=625 <= Bare=729 · SoulShard Hull 100→85, ES 214→247 (11 relics) |
| PASS | Act 4 Ashen Sanctum (Lv 31–40, Boss Purr-dition) & Act 5+ 4-Biome Cycle (Mk.2) | A4=ashen_sanctum(Lv31–40,boss_purrdition) · Cycle: A5=twilight_airspace → A6=cinder_caverns → A7=molten_core → A8=ashen_sanctum |
| PASS | v1.7.0 Overhaul: Additive +Dmg% × Mult Penalties, Stackable Homing Cap, Diminishing Vortex, Loot Weights & Act Evaluator | HVY+HVY+2×=1.568× (exp 1.568×) · Homing=22°/44° · VTX=58→89px · AvgDrop W7.8%/M66.8%/C25.5% · Starter A1(C 0.87×)→A3(D 0.12×) |
| PASS | Zero-Dead-Slot Preset & Benchmark Integrity Audit (Act 1–6 Kits, Curated & Progression Builds) | 29/29 presets & benchmarks verified (0 unused slots, 0 warnings, 0 no-op triggers, 100% Act-unlocked & active cube synergies) |
| PASS | Targeted Drop Bias Focus, Act 2 Spider Lunge Buff & Stage 1-1 Tutorial Combo | ProjBias M88%/C8% (67% atk mods) · ModBias M88%/C8% (92% support) · DefBias C67% · SpiderLunge=40dmg · TutCombo=1blk/1trig |
| PASS | Intra-Act iLvl Variance & Boss Chase: higher stages lean higher, A1 Boss chase lands 15–19, weapons <= areaLevel | Act 3 Avg Module iLvl: 3-1=21.92 → 3-2=23.99 → 3-3=27.27 → 3-4=29.26 · A1 Boss Chase=170/400 in [15..19] (OOB=0) · WpnViolations=0 |
| PASS | ES-Unarmored Fix, Weapon+Projectile Drought, Stage Grading, Heavy Drift & Tortie/Gilded Tuning | ES0Arm=40/60hull vs ES2000Arm=40/20hull · WpnDrought=true · ProjDrought=true · A3-1(10.8s)<A3-4(22.9s) · DriftSpd=0.45/+75ms · GildedHP=520 |
| PASS | Rarity-First Power Curve (iLvl15 Ace > iLvl25 White), Shotgun Flak Range Tiers & Stage 1-2 Defense Pair | iLvl15Ace=2.27× > iLvl25Std=1.94× < iLvl25Brass=2.41× · Ranges: Flak=285px < Arc=634px < Rivet=1073px < Lance=1160px · Stage1-2PairSynergies=2/2 |
| PASS | Sawtooth Rebalance, Piercing Tip -4% Trade-off, On-Bounce Buff & Act 5+ Parity/Boss Cycling | SAW=16dmg/0.56×/P1/B2/1.75s · PRC=0.96× · BNC=1.32× · 4-4→5-1 HP: Imp(1971)<Tabby(2202), Purr(65248)<Baron5-1(68080)<Baron5-4(145197) · 5-2 Target=3130 (A) |
| PASS | v1.7.2 Ricochet Identity, Outlier Trims, Homing Buff, Stage-Scaled Kits & DPS_MODEL_DRIFT Flag | SAW_ramp=0.32 · BNC=1.32× · KIL=2.15× · SOL_wisp=0.3× · HOM=+10%Spd/+8%Crit · Kit4-1(Lv31/6c)→4-4(Lv40/7c) · DriftFlag=true |
| PASS | v1.8.0 Gilded Baron Bazaar Economy, Exponential Scrip Curve, Shelf Integrity, Act Escalation & 1-Weapon/Stage Cap | A1→A2=51%, A1→A4=13% · BuyPower[A2=25%, A3=25%, A4=25%] · HoarderA4=40% · WpnSlot=54% (viol=0) · Specials=84/500 · BaronActRate=95% (A1=0) · 2ndWpnCapViol=0 |

## 2. Automated Balance Alerts

- **Alert**: On-Kill underperforms On-Hit in 3-slot Swarm (333 vs 446 DPS) — consider buffing On-Kill payload multiplier.
- **Alert**: 33 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → 6× → RVT (820/s).
- **Alert**: Unused module alert: "Homing Seeker" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "6-Way Nova" appeared in 0 / 120 top Single-Target & Swarm builds.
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
| Mid 5s (iLvl 45) · Heavy + Rivet → On-Hit → Twin + Flak | **4346** (S+) | **8093** (S+) | 0.7s | 9/s | 869/1619 | Balanced |
| Mid 5s (iLvl 45) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **1317** (S+) | **8421** (S+) | 2.4s | 5/s | 263/1684 | Swarm Clear |
| Mid 5s (iLvl 45) · Pierce + Sawtooth → On-Kill → Nova + Flare | **534** (S+) | **22122** (S+) | 5.9s | 65/s | 107/4424 | Swarm Clear |
| Endgame 8s Boss (iLvl 65) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **46504** (S+) | **107941** (S+) | 0.1s | 10/s | 5813/13493 | Balanced |
| Endgame 8s Swarm (iLvl 65) · Rapid + Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **3888** (S+) | **640977** (S+) | 0.8s | 269/s | 486/80122 | Swarm Clear |
| Mid 4s (iLvl 25) · Deadeye + Rivet → On-Crit → Sawtooth (Crit Sniper) | **904** (S+) | **1079** (S) | 3.5s | 6/s | 226/270 | Boss / Single |
| Mid 4s (iLvl 25) · Choke + Tri-Fan + Gyro-Glaive (Return Cut) | **757** (S+) | **1575** (S+) | 4.2s | 6/s | 189/394 | Balanced |
| Mid 5s (iLvl 45) · Drift + Magneto-Snare → On-Expire → Twin + Sky-Mine | **3015** (S+) | **5413** (S+) | 1s | 4/s | 603/1083 | Balanced |
| Endgame 8s Stress (iLvl 65) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **6072** (S+) | **66841** (S+) | 0.5s | 282/s | 759/8355 | Swarm Clear |
| Act 4 Signature 6s (iLvl 37) · Deadeye + Sawtooth → On-Bounce → Twin + Soul-Shard Lance | **2196** (S+) | **5634** (S+) | 1.4s | 9/s | 366/939 | Balanced |
| Pinnacle 10s Boss (iLvl 65) · Deadeye + Choke + Tri + Rivet → Crit → Heavy + Twin + Glaive → Expire → Saw | **475401** (S+) | **709590** (S+) | 0s | 40/s | 47540/70959 | Boss / Single |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 6204 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | RPD → RPD → FLR | **196** (S) | **309** (A) | 16.1s | 8/s | 65/103 | Balanced |
| 2 | CRT → RPD → RVT | **190** (S) | **190** (B) | 16.6s | 7/s | 63/63 | Boss / Single |
| 3 | RVT → EXP→ → FLR | **187** (S) | **243** (A) | 16.9s | 8/s | 62/81 | Boss / Single |
| 4 | ARC → EXP→ → FLR | **185** (S) | **300** (A) | 17.1s | 8/s | 62/100 | Balanced |
| 5 | HVY → RPD → RVT | **182** (S) | **182** (B) | 17.3s | 7/s | 61/61 | Boss / Single |
| 6 | RPD → CHK → RVT | **180** (S) | **180** (B) | 17.5s | 8/s | 60/60 | Boss / Single |
| 7 | RVT → EXP→ → SOL | **174** (S) | **238** (A) | 18.1s | 7/s | 58/79 | Boss / Single |
| 8 | RPD → CHK → ARC | **173** (S) | **317** (S) | 18.2s | 8/s | 58/106 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → HIT→ → GLV | **121** (A) | **446** (S) | 26.1s | 8/s | 40/149 | Swarm Clear |
| 2 | PRC → RPD → ARC | **111** (B) | **428** (S) | 28.4s | 7/s | 37/143 | Swarm Clear |
| 3 | GLV → HIT→ → FLK | **121** (A) | **396** (S) | 26.1s | 9/s | 40/132 | Swarm Clear |
| 4 | 3× → 3× → FLK | **129** (A) | **376** (S) | 24.5s | 18/s | 43/125 | Swarm Clear |
| 5 | 3× → 3× → GLV | **114** (B) | **376** (S) | 27.7s | 14/s | 38/125 | Swarm Clear |
| 6 | PRC → 3× → ARC | **85** (B) | **368** (S) | 37.1s | 10/s | 28/123 | Swarm Clear |
| 7 | PRC → PRC → ARC | **62** (C) | **367** (S) | 50.9s | 4/s | 21/122 | Swarm Clear |
| 8 | GLV → HIT→ → SOL | **125** (A) | **361** (S) | 25.2s | 8/s | 42/120 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 6× → NAP | **13** (D) | **50** (D) | 242.8s | 13/s | 4/17 | Swarm Clear |
| 2 | 6× → 6× → VTX | **16** (D) | **43** (D) | 197.3s | 20/s | 5/14 | Swarm Clear |
| 3 | 6× → 6× → MGM | **17** (D) | **71** (D) | 185.6s | 19/s | 6/24 | Swarm Clear |
| 4 | 6× → 6× → MNE | **17** (D) | **80** (D) | 185.6s | 21/s | 6/27 | Swarm Clear |
| 5 | 6× → 6× → FLR | **19** (D) | **80** (D) | 166.1s | 27/s | 6/27 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 45 · 1650 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CRT → CRT → HVY → RPD → ARC | **10380** (S+) | **19096** (S+) | 0.3s | 10/s | 2076/3819 | Balanced |
| 2 | CRT → CRT → HVY → RPD → FLR | **10087** (S+) | **11055** (S+) | 0.3s | 7/s | 2017/2211 | Boss / Single |
| 3 | CRT → CRT → HVY → RPD → RVT | **10053** (S+) | **10053** (S+) | 0.3s | 10/s | 2011/2011 | Boss / Single |
| 4 | CRT → HVY → RPD → OVP → RVT | **9286** (S+) | **7362** (S+) | 0.3s | 9/s | 1857/1472 | Boss / Single |
| 5 | CRT → HVY → RVT → CRT→ → FLR | **9214** (S+) | **12155** (S+) | 0.3s | 9/s | 1843/2431 | Boss / Single |
| 6 | ARC → EXP→ → CRT → HVY → SOL | **9199** (S+) | **13876** (S+) | 0.3s | 10/s | 1840/2775 | Boss / Single |
| 7 | HVY → ARC → EXP→ → CRT → SOL | **9152** (S+) | **13976** (S+) | 0.3s | 9/s | 1830/2795 | Boss / Single |
| 8 | CRT → CRT → RPD → CHK → RVT | **9079** (S+) | **9079** (S+) | 0.3s | 12/s | 1816/1816 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → GLV → KIL→ → GLV | **499** (S) | **211184** (S+) | 6.3s | 43/s | 100/42237 | Swarm Clear |
| 2 | GLV → KIL→ → GLV → KIL→ → FLK | **515** (S) | **175706** (S+) | 6.1s | 44/s | 103/35141 | Swarm Clear |
| 3 | GLV → KIL→ → GLV → KIL→ → MNE | **500** (S) | **175558** (S+) | 6.3s | 43/s | 100/35112 | Swarm Clear |
| 4 | GLV → KIL→ → GLV → KIL→ → SOL | **511** (S) | **153210** (S+) | 6.2s | 44/s | 102/30642 | Swarm Clear |
| 5 | GLV → KIL→ → GLV → KIL→ → MGM | **493** (S) | **146531** (S+) | 6.4s | 43/s | 99/29306 | Swarm Clear |
| 6 | GLV → KIL→ → GLV → KIL→ → FLR | **521** (S+) | **143280** (S+) | 6.1s | 45/s | 104/28656 | Swarm Clear |
| 7 | PRC → ARC → KIL→ → PRC → MNE | **527** (S+) | **139098** (S+) | 6s | 25/s | 105/27820 | Swarm Clear |
| 8 | GLV → KIL→ → GLV → KIL→ → SAW | **501** (S) | **134905** (S+) | 6.3s | 43/s | 100/26981 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 65 · 1540 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CRT → HVY → RVT → CRT→ → CRT → CRT → HVY → SOL | **385156** (S+) | **545573** (S+) | 0s | 8/s | 48145/68197 | Boss / Single |
| 2 | HVY → ARC → EXP→ → CRT → CRT → HVY → OVP → SOL | **369937** (S+) | **413646** (S+) | 0s | 9/s | 46242/51706 | Boss / Single |
| 3 | HVY → ARC → EXP→ → CRT → CRT → HVY → 3× → SOL | **368715** (S+) | **594963** (S+) | 0s | 17/s | 46089/74370 | Boss / Single |
| 4 | CRT → HVY → RVT → CRT→ → CRT → CRT → HVY → FLR | **364727** (S+) | **381687** (S+) | 0s | 9/s | 45591/47711 | Boss / Single |
| 5 | HVY → ARC → EXP→ → CRT → CRT → HVY → OVP → FLK | **361255** (S+) | **585691** (S+) | 0s | 9/s | 45157/73211 | Boss / Single |
| 6 | CRT → HVY → RVT → CRT→ → CRT → CRT → HVY → FLK | **361080** (S+) | **589636** (S+) | 0s | 8/s | 45135/73705 | Boss / Single |
| 7 | HVY → RVT → EXP→ → CRT → CRT → HVY → OVP → SOL | **359772** (S+) | **397948** (S+) | 0s | 8/s | 44972/49744 | Boss / Single |
| 8 | HVY → RVT → EXP→ → CRT → CRT → HVY → 3× → SOL | **358994** (S+) | **574780** (S+) | 0s | 16/s | 44874/71848 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → PRC → MNE | **1739** (S+) | **75469653** (S+) | 1.8s | 173/s | 217/9433707 | Swarm Clear |
| 2 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → PRC → FLK | **1756** (S+) | **60364261** (S+) | 1.8s | 174/s | 220/7545533 | Swarm Clear |
| 3 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → PRC → MGM | **1728** (S+) | **50154598** (S+) | 1.8s | 171/s | 216/6269325 | Swarm Clear |
| 4 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → DRF → MNE | **1732** (S+) | **46667259** (S+) | 1.8s | 172/s | 217/5833407 | Swarm Clear |
| 5 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → HVY → GLV | **1735** (S+) | **46162823** (S+) | 1.8s | 172/s | 217/5770353 | Swarm Clear |
| 6 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → PRC → ARC | **1768** (S+) | **45663183** (S+) | 1.8s | 175/s | 221/5707898 | Swarm Clear |
| 7 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → CRT → GLV | **1739** (S+) | **45138130** (S+) | 1.8s | 173/s | 217/5642266 | Swarm Clear |
| 8 | GLV → KIL→ → GLV → KIL→ → GLV → KIL→ → PRC → GLV | **1739** (S+) | **43054566** (S+) | 1.8s | 173/s | 217/5381821 | Swarm Clear |

## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)

| Module | Kind | Top-60 ST | Top-60 Swarm | Status |
| --- | --- | --- | --- | --- |
| Rivet Bolt (`RVT`) | projectile | 30/60 | 3/60 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 8/60 | 11/60 | Healthy |
| Incendiary Flare (`FLR`) | projectile | 14/60 | 4/60 | Boss Specialist |
| Arc Spark (`ARC`) | projectile | 23/60 | 16/60 | Healthy |
| Sawtooth Disc (`SAW`) | projectile | 0/60 | 2/60 | Swarm Specialist |
| Napalm Canister (`NAP`) | projectile | 0/60 | 2/60 | Swarm Specialist |
| Gyro-Glaive (`GLV`) | projectile | 4/60 | 40/60 | Swarm Specialist |
| Clockwork Sky-Mine (`MNE`) | projectile | 3/60 | 14/60 | Swarm Specialist |
| Magneto-Snare (`VTX`) | projectile | 1/60 | 0/60 | Boss Specialist |
| Magma Mortar (`MGM`) | projectile | 0/60 | 2/60 | Swarm Specialist |
| Soul-Shard Lance (`SOL`) | projectile | 16/60 | 4/60 | Boss Specialist |
| Heavy Shot (`HVY`) | modifier | 38/60 | 5/60 | Boss Specialist |
| Homing Seeker (`HOM`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Piercing Tip (`PRC`) | modifier | 0/60 | 32/60 | Swarm Specialist |
| Ricochet Rim (`RIC`) | modifier | 1/60 | 0/60 | Boss Specialist |
| Rapid Fire (`RPD`) | modifier | 19/60 | 2/60 | Boss Specialist |
| Deadeye Lens (`CRT`) | modifier | 41/60 | 4/60 | Boss Specialist |
| Sniper Choke (`CHK`) | modifier | 5/60 | 2/60 | Boss Specialist |
| Heavy Drift (`DRF`) | modifier | 0/60 | 5/60 | Swarm Specialist |
| Splitting Fork (`FRK`) | modifier | 0/60 | 3/60 | Swarm Specialist |
| Thermal Overpressure (`OVP`) | modifier | 9/60 | 0/60 | Boss Specialist |
| Double Shot (`2×`) | multicast | 0/60 | 1/60 | Swarm Specialist |
| Triple Fan (`3×`) | multicast | 5/60 | 7/60 | Healthy |
| 6-Way Nova (`6×`) | multicast | 0/60 | 0/60 | Unused (Buff/Rework) |
| On Hit (`HIT→`) | trigger | 0/60 | 5/60 | Swarm Specialist |
| On Kill (`KIL→`) | trigger | 0/60 | 41/60 | Swarm Specialist |
| 0.45s Fuse (`T45→`) | trigger | 2/60 | 0/60 | Boss Specialist |
| On Crit (`CRT→`) | trigger | 7/60 | 0/60 | Boss Specialist |
| On Expire (`EXP→`) | trigger | 31/60 | 0/60 | Boss Specialist |
| On Bounce (`BNC→`) | trigger | 0/60 | 0/60 | Unused (Buff/Rework) |

## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)

> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Act 3 Lv 25 Swarm salvos (60 dmg / 1289 acc) and Act 3 Lv 30 Boss Heavy salvos (113 dmg / 1319 acc).

| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zero-Start Baseline (0 Cubes · 0 Relics) | 100+0 | 0% / 0% | **100** (D) | **100** (D) | **100** (D) | 99 | 0/0 Syn · 0 Plain | Baseline |
| Unactivated 9-Cube Synergy Grid (Ace iLvl 25 · 0/9 Active) | 292+168 | 42% / 27% | **967** (B) | **765** (B) | **860** (B) | 478 | 0/9 Syn · 0 Plain | Balanced Defense |
| High-Output Plain Grid (9 Ace Plain iLvl 25 · 0 Relics) | 220+210 | 58% / 32% | **1107** (B) | **829** (B) | **958** (B) | 457 | 0/0 Syn · 9 Plain | Balanced Defense |
| Activated Hybrid Synergy Grid (9 Ace iLvl 25 · 9/9 Active) | 404+364 | 54% / 26% | **1808** (A) | **1366** (A) | **1572** (A) | 792 | 9/9 Syn · 0 Plain | Balanced Defense |
| Synergy Master Tri-Core (9 Ace iLvl 25 · TriCore + Aegis + Baffle) | 443+484 | 61% / 32% | **3053** (S) | **2515** (S) | **2771** (S) | 1200 | 9/9 Syn · 0 Plain | Balanced Defense |
| Pure Armor Ironclad (9 Ace ARM iLvl 25 · Bulwark + Baffle + Scarf) | 145+0 | 82% / 0% | **4075** (S) | **801** (B) | **1807** (A) | 321 | 9/9 Syn · 0 Plain | Swarm Tank |
| Evasion Ghostwing (6 EVA / 3 SHD Ace iLvl 25 · Ghostwing + Dynamo + Scarf) | 100+224 | 0% / 63% | **1364** (A) | **1325** (A) | **1344** (A) | 323 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Pure Shield Dynamo (9 Ace SHD iLvl 25 · Dynamo + Aegis + Siphon) | 100+1359 | 0% / 0% | **2973** (S) | **2868** (S) | **2920** (S) | 1200 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Hull Dreadnought (6 HUL / 3 ARM Ace iLvl 25 · Rivets + Baffle + Scarf) | 1415+0 | 66% / 0% | **5667** (S+) | **3289** (S+) | **4317** (S+) | 1891 | 9/9 Syn · 0 Plain | Swarm Tank |
| Endgame Legendary Synergy (9 Mythic iLvl 65 · TriCore + Aegis + Baffle) | 1274+1527 | 84% / 61% | **32146** (S+) | **18026** (S+) | **24072** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |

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
| iLvl 50 | **3.87×** (61.9 dmg · 252 ARM) | **4.80×** (76.8 dmg · 312 ARM) | **5.96×** (95.3 dmg · 387 ARM) | **7.43×** (118.9 dmg · 483 ARM) |
| iLvl 60 | **5.10×** (81.6 dmg · 332 ARM) | **6.32×** (101.2 dmg · 411 ARM) | **7.85×** (125.7 dmg · 511 ARM) | **9.79×** (156.7 dmg · 637 ARM) |
| iLvl 70 | **6.72×** (107.6 dmg · 437 ARM) | **8.34×** (133.4 dmg · 542 ARM) | **10.35×** (165.6 dmg · 673 ARM) | **12.91×** (206.5 dmg · 839 ARM) |

## 10. Simulated 5-Wave Tight Loot Economy (10,000 Sorties)

> Modeled across Waves 1–4 (24 regular mobs + 2 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **1.80** (plus **0%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (24 kills) | 2.19% | 0.52 | 78.2% | 19.8% | 2% | 0% | Boss Tier |
| Elite Ace (2 kills) | 9.7% | 0.19 | 27.6% | 54% | 18.4% | 0% | Boss Tier |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 28.2% | 71.8% | 0% | Boss Tier |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.08 | 15.8% | 56.5% | 27.8% | 0% | Boss Tier |
| Boss Timeless Relic Roll | 0% | 0.00 | — | — | — | 100.0% | Timeless |

## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)

> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stage 1-1 | Tabby Scout (Act 1 Start) | **Lv 1** (drops iLvl 1) | 62 HP | 14 dmg / 420 acc | Starter 3s · Std iLvl 1 | **0.4s** (141 DPS) | **100 EHP** (0 cubes) |
| Stage 1-4 | Baron von Whiskers (Act 1 Boss) | **Lv 10** (drops iLvl 10) | 3156 HP | 45 dmg / 528 acc | Act 1 3s · Brass iLvl 7 | **17.3s** (182 DPS) | **167 EHP** (3 cubes) |
| Stage 2-4 | Arachne von Silk (Act 2 Boss) | **Lv 20** (drops iLvl 20) | 8659 HP | 74 dmg / 859 acc | Act 2 4s · Brass iLvl 17 | **18.7s** (462 DPS) | **237 EHP** (4 cubes) |
| Stage 3-4 | Ignis von Vulcan (Act 3 Boss) | **Lv 30** (drops iLvl 30) | 22040 HP | 121 dmg / 1375 acc | Act 3 5s · Ace iLvl 27 | **12.2s** (1811 DPS) | **1008 EHP** (6 cubes) |
| Stage 4-4 | Lord Purr-dition (Act 4 Boss) | **Lv 40** (drops iLvl 40) | 65248 HP | 226 dmg / 2411 acc | Act 4 6s · Ace iLvl 37 | **29.7s** (2196 DPS) | **1302 EHP** (7 cubes) |
| Stage 5-4 | Baron Mk.2 (Act 5 Boss) | **Lv 50** (drops iLvl 50) | 145197 HP | 282 dmg / 3292 acc | Act 5 8s · Leg iLvl 47 | **9.2s** (15856 DPS) | **4376 EHP** (9 cubes) |
