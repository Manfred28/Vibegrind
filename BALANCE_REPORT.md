# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **2987ms** · Evaluated **9411** builds + **10,000** 5-wave loot sorties directly through the production compilers.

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
| PASS | Parent -90% penalty inherits across Depth 0 → 1 → 2 | D0=0.1x (2 dmg), D1=0.09x (2 dmg), D2=0.2385x (4 dmg) |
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
| PASS | 10,000-stage Campaign Loot Economy: ~1.8–2.4 drops/stage, 0% tabled Legendaries & 0% tabled Relics | Mob=2.19% (0 Leg), Elite=10.2% (0 Leg), Finale=1.08 (72.5% Ace, 0% Leg, 0% Relic), Total/Stage=1.81 |
| PASS | 10× Gear-Up Curve (2.32× HP / 1.58× Dmg / 1.37× iLvl per 10 Lv): iLvl 1 falls off by Act 3 while geared builds hold | Lv1 Tabby=0.44s, iLvl1 vs Lv21 Tabby=2.4s (Geared Lv27=0.17s), iLvl1 vs Lv41 Tabby=15.6s, Naked Lv30/50 Heavy=0.88/0.35 hits, Lv20 Boss=6.9s, Lv50 Boss=10s (Mitigated=11.9 hits) |
| PASS | All 11 Projectile Archetypes carry distinct signature mechanics & zone radius caps hold | RVT, FLK, FLR, ARC, SAW, NAP(92->96px), GLV(+25%), MNE(50px), VTX(58->60px), MRT(3 slag, +22% Scorch), SOL(+18% Sunder, 2 wisps) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=96/SW=261 (Swarm Clear), Nova+HVY+NAP ST=44/SW=193 vs 2×HVY+RVT ST=127 & 2×HVY+SAW ST=73 |
| PASS | Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag | Solo NAP=0.999s (1.00/s), Rapid+NAP=0.741s, Multi[ARC/NAP]=0.15s/0.969s (Fast=0.794s, Slow=1.126s), Trig[RVT→ARC vs RVT→NAP]=0.205s vs 0.474s |
| PASS | Strict 10× Act-Band Weapon Slot Ladder: L1–10=3s, L21–30=4–5s, L41–50=6–7s, L61+ Pinnacle reaches 9–10s | L10=3-3s, L25=4-5s, L45=6-7s, L65 Leg max=10s (cap 10) |
| PASS | Deadeye Lens + On-Crit synergy: 0% crit parent gains nothing; Deadeye+Rivet→Crit spikes cleanly | Arc(0%crit)→CRT→SAW=56 vs Bare Arc=89 · Deadeye+RVT→CRT→SAW=156 vs Deadeye+RVT=122 |
| PASS | Sniper Choke tightens Triple Fan Boss DPS (+15%+) without collapsing 6-Way Nova ring | Tri+RVT=110 -> Choke+Tri+RVT=158 ST DPS · Choke+Nova pattern=ring |
| PASS | Heavy Drift slows rounds, extends lifetime, and strictly obeys Napalm 115px cap | Speed 500->115, Life 0.88s->3.25s, Zone 115px (<=115px) |
| PASS | Splitting Fork spikes Swarm clear & Magneto-Snare/Sky-Mine caps hold (6 vortices / 18 mines) | Fork+RVT SW=176 vs Bare=96 · Nova+VTX ST=43/SW=112 · Caps=6/18 |
| PASS | On-Expire trigger amplifies Sky-Mine & Glaive payoffs while enforcing heavy trigger cast-time drag | MNE→EXP→FLK SW=318 vs Bare MNE=180 · GLV→EXP→ARC 0.496s vs NAP 0.765s |
| PASS | Outlier Rebalance: Choked Tri-Fan beats 6-Way Nova on Boss ST & buffed On-Hit rivals Fuse | Choke+Tri+SAW=92 > Nova+HVY+SAW=42 · RVT→HIT→SAW=115 vs RVT→FUSE→SAW=121 |
| PASS | Area-Level Defense Decay: 50% Lv1 Armor & Evasion smoothly drop across Area Lv 1→41 | EVA 420: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% · ARM 140: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% |
| PASS | Unified iLvl Slot Bands Across All Chassis Archetypes (L25=4–5s, L45=6–7s) with distinct frame DPS | All frames: L25=4-5s, L45=6-7s · 4s Bulldog ST=1161 vs 4s Sopwith ST=1030 |
| PASS | Endless Drop Density Normalization (W6+ throttled, W1–5 intact) & +15% Enemy Bullet Speed | Density[W1=1, W4=1, W6=0.56, W7=0.494, W12=0.37] · EndlessDiminish[1→0.44→0.14] · BulletSpd=1.15× |
| PASS | Strict Weapon iLvl Cap (<= monsterLevel) & Max-1 Wave Event per Stage (Act 1 clean, Act 2+ ~42%) | WeaponCapViolations=0/500 · Act1Events=0 · MaxEvents/Stage=1 · Act2–4 Stage Event Rate=41.8% |
| PASS | Canonical Act Sky Event Unlocks (Swarm deferred to Act 4+) & Event-Aware LOOT_FLOOD (>4 clean / >5 event) | A1=[] · A2=[hold_the_line,treasure_cat] · A3=[hold_the_line,treasure_cat,ace_squadron,flak_barrage] · Flood(5 clean=true, 5 ev=false, 6 ev=true) |
| PASS | Act 3 Signature Kit: Magma Mortar + Thermal Overpressure combo & Obsidian Core Mantle (+18% ARM/Hull) | Mortar SW=553 -> Thermal+MRT→EXP→NAP SW=1694 · OVP Burn +30%→+49% · Mantle ARM 302→356, Hull 193→228 |
| PASS | Act 3 Molten Core Biome (Lv 21–30, Boss Ignis) & Combo-Gated Act 1→4 Unlock Ladder | Act 3=molten_core (Lv 21–30, Boss=boss_ignis) · Unlocks A1=7 → A2=15 → A3=24 → A4=30/30 |
| PASS | Act 4 Signature Kit: Soul-Shard Lance + On-Bounce (cap 2) & Crimson Soul-Shard (Hull→ES +20% rate) | SAW ST=340 → RIC+SAW→BNC→EYE+SOL ST=3097 · 0-bounce RVT→BNC=602 <= Bare=729 · SoulShard Hull 100→85, ES 214→247 (11 relics) |
| PASS | Act 4 Ashen Sanctum (Lv 31–40, Boss Purr-dition) & Act 5+ 4-Biome Cycle (Mk.2) | A4=ashen_sanctum(Lv31–40,boss_purrdition) · Cycle: A5=twilight_airspace → A6=cinder_caverns → A7=molten_core → A8=ashen_sanctum |
| PASS | v1.7.0 Overhaul: Additive +Dmg% × Mult Penalties, Stackable Homing Cap, Diminishing Vortex, Loot Weights & Act Evaluator | HVY+HVY+2×=1.568× (exp 1.568×) · Homing=22°/44° · VTX=58→89px · AvgDrop W15.8%/M60.1%/C24.1% · Starter A1(C 0.87×)→A3(D 0.12×) |
| PASS | Zero-Dead-Slot Preset & Benchmark Integrity Audit (Act 1–6 Kits, Curated & Progression Builds) | 29/29 presets & benchmarks verified (0 unused slots, 0 warnings, 0 no-op triggers, 100% Act-unlocked & active cube synergies) |
| PASS | Targeted Drop Bias Focus, Act 2 Spider Lunge Buff & Stage 1-1 Tutorial Combo | ProjBias M85%/C7% (73% atk mods) · ModBias M85%/C7% (90% support) · DefBias C66% · SpiderLunge=40dmg · TutCombo=1blk/1trig |
| PASS | Intra-Act iLvl Variance & Boss Chase: higher stages lean higher, A1 Boss chase lands 15–19, weapons <= areaLevel | Act 3 Avg Module iLvl: 3-1=21.91 → 3-2=24.07 → 3-3=27.24 → 3-4=29.3 · A1 Boss Chase=185/400 in [15..19] (OOB=0) · WpnViolations=0 |
| PASS | ES-Unarmored Fix, Weapon+Projectile Drought, Stage Grading, Heavy Drift & Tortie/Gilded Tuning | ES0Arm=40/60hull vs ES2000Arm=40/20hull · WpnDrought=true · ProjDrought=true · A3-1(10.8s)<A3-4(22.9s) · DriftSpd=0.45/+75ms · GildedHP=646 |
| PASS | Rarity-First Power Curve (iLvl15 Ace > iLvl25 White), Shotgun Flak Range Tiers & Stage 1-2 Defense Pair | iLvl15Ace=2.27× > iLvl25Std=1.94× < iLvl25Brass=2.41× · Ranges: Flak=285px < Arc=634px < Rivet=1073px < Lance=1160px · Stage1-2PairSynergies=2/2 |
| PASS | Sawtooth Rebalance, Piercing Tip -4% Trade-off, On-Bounce Buff & Act 5+ Parity/Boss Cycling | SAW=16dmg/0.56×/P1/B2/1.75s · PRC=0.96× · BNC=1.15× · 4-4→5-1 HP: Imp(1971)<Tabby(2202), Purr(65248)<Baron5-1(68080)<Baron5-4(145197) · 5-2 Target=3130 (A) |

## 2. Automated Balance Alerts

- **Alert**: 22 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: GLV → KIL→ → PRC → FLK → KIL→ → 3× → 3× → ARC (460/s).
- **Alert**: Unused module alert: "Sawtooth Disc" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "Homing Seeker" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Dominant staple alert: "On Kill" appears in 0/60 top ST and 48/60 top Swarm builds.
- **Alert**: Unused module alert: "On Bounce" appeared in 0 / 120 top Single-Target & Swarm builds.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **141** (A) | **195** (B) | 22.4s | 9/s | 47/65 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **111** (B) | **409** (S) | 28.4s | 5/s | 37/136 | Swarm Clear |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **66** (C) | **779** (S+) | 47.8s | 4/s | 22/260 | Swarm Clear |
| Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial) | **113** (B) | **300** (A) | 27.9s | 2/s | 38/100 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **121** (A) | **152** (B) | 26.1s | 6/s | 40/51 | Boss / Single |
| Mid 4s (iLvl 25) · Homing + Tri-Fan + Arc | **553** (S+) | **1270** (S+) | 5.7s | 12/s | 138/318 | Balanced |
| Mid 5s (iLvl 45) · Heavy + Rivet → On-Hit → Twin + Flak | **4346** (S+) | **13143** (S+) | 0.7s | 9/s | 869/2629 | Swarm Clear |
| Mid 5s (iLvl 45) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **1317** (S+) | **9861** (S+) | 2.4s | 5/s | 263/1972 | Swarm Clear |
| Mid 5s (iLvl 45) · Pierce + Sawtooth → On-Kill → Nova + Flare | **389** (S) | **26346** (S+) | 8.1s | 65/s | 78/5269 | Swarm Clear |
| Endgame 8s Boss (iLvl 65) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **43048** (S+) | **103619** (S+) | 0.1s | 10/s | 5381/12952 | Balanced |
| Endgame 8s Swarm (iLvl 65) · Rapid + Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **3888** (S+) | **805446** (S+) | 0.8s | 269/s | 486/100681 | Swarm Clear |
| Mid 4s (iLvl 25) · Deadeye + Rivet → On-Crit → Sawtooth (Crit Sniper) | **789** (S+) | **1002** (S) | 4s | 6/s | 197/251 | Boss / Single |
| Mid 4s (iLvl 25) · Choke + Tri-Fan + Gyro-Glaive (Return Cut) | **728** (S+) | **1575** (S+) | 4.3s | 6/s | 182/394 | Balanced |
| Mid 5s (iLvl 45) · Drift + Magneto-Snare → On-Expire → Twin + Sky-Mine | **3015** (S+) | **8581** (S+) | 1s | 4/s | 603/1716 | Swarm Clear |
| Endgame 8s Stress (iLvl 65) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **4834** (S+) | **58361** (S+) | 0.7s | 282/s | 604/7295 | Swarm Clear |
| Act 4 Signature 6s (iLvl 37) · Deadeye + Sawtooth → On-Bounce → Twin + Soul-Shard Lance | **1961** (S+) | **5313** (S+) | 1.6s | 9/s | 327/886 | Balanced |
| Pinnacle 10s Boss (iLvl 65) · Deadeye + Choke + Tri + Rivet → Crit → Heavy + Twin + Glaive → Expire → Saw | **376643** (S+) | **639976** (S+) | 0s | 40/s | 37664/63998 | Boss / Single |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 6204 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | RPD → RPD → FLR | **196** (S) | **309** (A) | 16.1s | 8/s | 65/103 | Balanced |
| 2 | CRT → RPD → RVT | **190** (S) | **190** (B) | 16.6s | 7/s | 63/63 | Boss / Single |
| 3 | RVT → EXP→ → SOL | **188** (S) | **266** (A) | 16.8s | 7/s | 63/89 | Boss / Single |
| 4 | RVT → EXP→ → FLR | **187** (S) | **243** (A) | 16.9s | 8/s | 62/81 | Boss / Single |
| 5 | ARC → EXP→ → FLR | **185** (S) | **300** (A) | 17.1s | 8/s | 62/100 | Balanced |
| 6 | ARC → EXP→ → SOL | **185** (S) | **324** (S) | 17.1s | 8/s | 62/108 | Balanced |
| 7 | HVY → RPD → RVT | **182** (S) | **182** (B) | 17.3s | 7/s | 61/61 | Boss / Single |
| 8 | RPD → CHK → RVT | **180** (S) | **180** (B) | 17.5s | 8/s | 60/60 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | FLK → KIL→ → FLK | **61** (C) | **680** (S+) | 51.7s | 5/s | 20/227 | Swarm Clear |
| 2 | 3× → 3× → FLK | **129** (A) | **648** (S+) | 24.5s | 18/s | 43/216 | Swarm Clear |
| 3 | FLK → KIL→ → MNE | **54** (D) | **634** (S+) | 58.4s | 4/s | 18/211 | Swarm Clear |
| 4 | GLV → HIT→ → FLK | **117** (A) | **606** (S+) | 27s | 9/s | 39/202 | Swarm Clear |
| 5 | PRC → 3× → FLK | **78** (C) | **584** (S+) | 40.5s | 7/s | 26/195 | Swarm Clear |
| 6 | GLV → HIT→ → MNE | **112** (B) | **575** (S+) | 28.2s | 8/s | 37/192 | Swarm Clear |
| 7 | FLK → KIL→ → NAP | **38** (D) | **564** (S+) | 83.1s | 3/s | 13/188 | Swarm Clear |
| 8 | PRC → 3× → MNE | **75** (C) | **554** (S+) | 42.1s | 5/s | 25/185 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 6× → NAP | **13** (D) | **61** (D) | 242.8s | 13/s | 4/20 | Swarm Clear |
| 2 | 6× → 6× → VTX | **16** (D) | **43** (D) | 197.3s | 20/s | 5/14 | Swarm Clear |
| 3 | 6× → 6× → MNE | **17** (D) | **148** (B) | 185.6s | 21/s | 6/49 | Swarm Clear |
| 4 | 6× → 6× → FLR | **19** (D) | **80** (D) | 166.1s | 27/s | 6/27 | Swarm Clear |
| 5 | 6× → 6× → ARC | **20** (D) | **100** (C) | 157.8s | 31/s | 7/33 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 45 · 1650 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CRT → HVY → RPD → RPD → SOL | **11107** (S+) | **16555** (S+) | 0.3s | 11/s | 2221/3311 | Boss / Single |
| 2 | CRT → CRT → HVY → RPD → SOL | **11066** (S+) | **15605** (S+) | 0.3s | 6/s | 2213/3121 | Boss / Single |
| 3 | CRT → CRT → RPD → RPD → SOL | **10690** (S+) | **15075** (S+) | 0.3s | 12/s | 2138/3015 | Boss / Single |
| 4 | ARC → EXP→ → CRT → HVY → SOL | **10566** (S+) | **15952** (S+) | 0.3s | 10/s | 2113/3190 | Boss / Single |
| 5 | HVY → ARC → EXP→ → CRT → SOL | **10402** (S+) | **15881** (S+) | 0.3s | 9/s | 2080/3176 | Boss / Single |
| 6 | CRT → CRT → HVY → RPD → ARC | **10380** (S+) | **19096** (S+) | 0.3s | 10/s | 2076/3819 | Balanced |
| 7 | RVT → EXP→ → CRT → HVY → SOL | **10306** (S+) | **14902** (S+) | 0.3s | 10/s | 2061/2980 | Boss / Single |
| 8 | HVY → RVT → EXP→ → CRT → SOL | **10260** (S+) | **14442** (S+) | 0.3s | 9/s | 2052/2888 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PRC → ARC → KIL→ → PRC → MNE | **527** (S+) | **314798** (S+) | 6s | 25/s | 105/62960 | Swarm Clear |
| 2 | GLV → KIL→ → DRF → PRC → MNE | **486** (S) | **288331** (S+) | 6.5s | 11/s | 97/57666 | Swarm Clear |
| 3 | GLV → KIL→ → HVY → PRC → MNE | **495** (S) | **274881** (S+) | 6.4s | 11/s | 99/54976 | Swarm Clear |
| 4 | GLV → KIL→ → CRT → PRC → MNE | **500** (S) | **269079** (S+) | 6.3s | 11/s | 100/53816 | Swarm Clear |
| 5 | PRC → ARC → KIL→ → PRC → FLK | **626** (S+) | **263510** (S+) | 5s | 30/s | 125/52702 | Swarm Clear |
| 6 | GLV → KIL→ → PRC → 3× → MNE | **485** (S) | **257041** (S+) | 6.5s | 28/s | 97/51408 | Swarm Clear |
| 7 | PRC → FLK → KIL→ → PRC → MNE | **553** (S+) | **226132** (S+) | 5.7s | 18/s | 111/45226 | Swarm Clear |
| 8 | GLV → KIL→ → DRF → PRC → FLK | **530** (S+) | **223650** (S+) | 6s | 12/s | 106/44730 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 65 · 1540 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CRT → HVY → RVT → CRT→ → CRT → CRT → HVY → SOL | **435839** (S+) | **612026** (S+) | 0s | 8/s | 54480/76503 | Boss / Single |
| 2 | HVY → ARC → EXP→ → CRT → CRT → HVY → 3× → SOL | **417544** (S+) | **667067** (S+) | 0s | 17/s | 52193/83383 | Boss / Single |
| 3 | HVY → ARC → EXP→ → CRT → CRT → HVY → OVP → SOL | **413782** (S+) | **461784** (S+) | 0s | 9/s | 51723/57723 | Boss / Single |
| 4 | HVY → RVT → EXP→ → CRT → CRT → HVY → 3× → SOL | **405979** (S+) | **643916** (S+) | 0s | 17/s | 50747/80490 | Boss / Single |
| 5 | HVY → RVT → EXP→ → CRT → CRT → HVY → OVP → SOL | **401825** (S+) | **443920** (S+) | 0s | 9/s | 50228/55490 | Boss / Single |
| 6 | HVY → ARC → EXP→ → CRT → CRT → HVY → HVY → SOL | **400692** (S+) | **571692** (S+) | 0s | 9/s | 50087/71462 | Boss / Single |
| 7 | HVY → RVT → EXP→ → CRT → CRT → HVY → HVY → SOL | **389237** (S+) | **550639** (S+) | 0s | 9/s | 48655/68830 | Boss / Single |
| 8 | CRT → HVY → RPD → RVT → CRT→ → CRT → HVY → SOL | **388251** (S+) | **560078** (S+) | 0s | 13/s | 48531/70010 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → PRC → FLK → KIL→ → HVY → PRC → MNE | **1815** (S+) | **42492270** (S+) | 1.7s | 60/s | 227/5311534 | Swarm Clear |
| 2 | GLV → KIL→ → PRC → FLK → KIL→ → DRF → PRC → MNE | **1801** (S+) | **42220646** (S+) | 1.8s | 59/s | 225/5277581 | Swarm Clear |
| 3 | GLV → KIL→ → PRC → FLK → KIL→ → CRT → PRC → MNE | **1819** (S+) | **41541523** (S+) | 1.7s | 60/s | 227/5192690 | Swarm Clear |
| 4 | GLV → KIL→ → HVY → PRC → MNE → KIL→ → PRC → MNE | **1643** (S+) | **39510920** (S+) | 1.9s | 54/s | 205/4938865 | Swarm Clear |
| 5 | GLV → KIL→ → PRC → MNE → KIL→ → HVY → PRC → MNE | **1666** (S+) | **39181004** (S+) | 1.9s | 55/s | 208/4897626 | Swarm Clear |
| 6 | GLV → KIL→ → PRC → MNE → KIL→ → DRF → PRC → MNE | **1654** (S+) | **38954079** (S+) | 1.9s | 54/s | 207/4869260 | Swarm Clear |
| 7 | GLV → KIL→ → PRC → MNE → KIL→ → CRT → PRC → MNE | **1673** (S+) | **38388849** (S+) | 1.9s | 55/s | 209/4798606 | Swarm Clear |
| 8 | PRC → ARC → KIL→ → PRC → MNE → KIL→ → PRC → MNE | **1651** (S+) | **34846298** (S+) | 1.9s | 121/s | 206/4355787 | Swarm Clear |

## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)

| Module | Kind | Top-60 ST | Top-60 Swarm | Status |
| --- | --- | --- | --- | --- |
| Rivet Bolt (`RVT`) | projectile | 32/60 | 0/60 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 4/60 | 34/60 | Swarm Specialist |
| Incendiary Flare (`FLR`) | projectile | 10/60 | 0/60 | Boss Specialist |
| Arc Spark (`ARC`) | projectile | 19/60 | 3/60 | Boss Specialist |
| Sawtooth Disc (`SAW`) | projectile | 0/60 | 0/60 | Unused (Buff/Rework) |
| Napalm Canister (`NAP`) | projectile | 0/60 | 2/60 | Swarm Specialist |
| Gyro-Glaive (`GLV`) | projectile | 0/60 | 36/60 | Swarm Specialist |
| Clockwork Sky-Mine (`MNE`) | projectile | 0/60 | 38/60 | Swarm Specialist |
| Magneto-Snare (`VTX`) | projectile | 1/60 | 0/60 | Boss Specialist |
| Magma Mortar (`MGM`) | projectile | 0/60 | 1/60 | Swarm Specialist |
| Soul-Shard Lance (`SOL`) | projectile | 36/60 | 1/60 | Boss Specialist |
| Heavy Shot (`HVY`) | modifier | 37/60 | 10/60 | Boss Specialist |
| Homing Seeker (`HOM`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Piercing Tip (`PRC`) | modifier | 0/60 | 44/60 | Swarm Specialist |
| Ricochet Rim (`RIC`) | modifier | 1/60 | 2/60 | Swarm Specialist |
| Rapid Fire (`RPD`) | modifier | 18/60 | 3/60 | Boss Specialist |
| Deadeye Lens (`CRT`) | modifier | 41/60 | 5/60 | Boss Specialist |
| Sniper Choke (`CHK`) | modifier | 6/60 | 3/60 | Boss Specialist |
| Heavy Drift (`DRF`) | modifier | 1/60 | 8/60 | Swarm Specialist |
| Splitting Fork (`FRK`) | modifier | 0/60 | 1/60 | Swarm Specialist |
| Thermal Overpressure (`OVP`) | modifier | 5/60 | 1/60 | Boss Specialist |
| Double Shot (`2×`) | multicast | 2/60 | 2/60 | Healthy |
| Triple Fan (`3×`) | multicast | 7/60 | 11/60 | Swarm Specialist |
| 6-Way Nova (`6×`) | multicast | 0/60 | 1/60 | Swarm Specialist |
| On Hit (`HIT→`) | trigger | 0/60 | 2/60 | Swarm Specialist |
| On Kill (`KIL→`) | trigger | 0/60 | 48/60 | Dominant Staple |
| 0.45s Fuse (`T45→`) | trigger | 6/60 | 0/60 | Boss Specialist |
| On Crit (`CRT→`) | trigger | 12/60 | 0/60 | Boss Specialist |
| On Expire (`EXP→`) | trigger | 24/60 | 0/60 | Boss Specialist |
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

> Modeled across Waves 1–4 (24 regular mobs + 2 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **1.81** (plus **0%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (24 kills) | 2.19% | 0.53 | 77.6% | 20.7% | 1.7% | 0% | Boss Tier |
| Elite Ace (2 kills) | 10.2% | 0.20 | 27.2% | 54.9% | 17.9% | 0% | Boss Tier |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 27.5% | 72.5% | 0% | Boss Tier |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.08 | 17.3% | 53.8% | 28.8% | 0% | Boss Tier |
| Boss Timeless Relic Roll | 0% | 0.00 | — | — | — | 100.0% | Timeless |

## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)

> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stage 1-1 | Tabby Scout (Act 1 Start) | **Lv 1** (drops iLvl 1) | 62 HP | 14 dmg / 420 acc | Starter 3s · Std iLvl 1 | **0.4s** (141 DPS) | **100 EHP** (0 cubes) |
| Stage 1-4 | Baron von Whiskers (Act 1 Boss) | **Lv 10** (drops iLvl 10) | 3156 HP | 45 dmg / 528 acc | Act 1 3s · Brass iLvl 7 | **17.3s** (182 DPS) | **167 EHP** (3 cubes) |
| Stage 2-4 | Arachne von Silk (Act 2 Boss) | **Lv 20** (drops iLvl 20) | 8659 HP | 74 dmg / 859 acc | Act 2 4s · Brass iLvl 17 | **18.7s** (462 DPS) | **237 EHP** (4 cubes) |
| Stage 3-4 | Ignis von Vulcan (Act 3 Boss) | **Lv 30** (drops iLvl 30) | 22040 HP | 121 dmg / 1375 acc | Act 3 5s · Ace iLvl 27 | **11.7s** (1878 DPS) | **1008 EHP** (6 cubes) |
| Stage 4-4 | Lord Purr-dition (Act 4 Boss) | **Lv 40** (drops iLvl 40) | 65248 HP | 226 dmg / 2411 acc | Act 4 6s · Ace iLvl 37 | **33.3s** (1961 DPS) | **1302 EHP** (7 cubes) |
| Stage 5-4 | Baron Mk.2 (Act 5 Boss) | **Lv 50** (drops iLvl 50) | 145197 HP | 282 dmg / 3292 acc | Act 5 8s · Leg iLvl 47 | **10.0s** (14448 DPS) | **4376 EHP** (9 cubes) |
