# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **2018ms** · Evaluated **9411** builds + **10,000** 5-wave loot sorties directly through the production compilers.

## Benchmark Enemy Level & HP Calibration
- **Stage 1-1 Tabby Scout (Lv 1)**: 62 HP
- **Stage 1-1 Calico Bomber (Lv 1)**: 118 HP
- **Swarm Pack Model (Lv 1)**: 5 enemies @ 87 avg HP
- **Stage 1-4 Boss — Baron von Whiskers (Lv 10)**: 3156 HP (**Single-Target** benchmark)
- **Stage 2-4 Boss — Dreadnought / Matriarch Tier (Lv 20)**: 7323 HP
- **Stage 5-4 Boss — Endgame Tier (Lv 50)**: 91444 HP

## 1. Automated Regression Invariants

| Status | Invariant | Details |
| --- | --- | --- |
| PASS | Parent -90% penalty inherits across Depth 0 → 1 → 2 | D0=0.1x (2 dmg), D1=0.09x (2 dmg), D2=0.2385x (5 dmg) |
| PASS | Parent multicast penalty (Twin 0.80×) inherits into On-Hit child | D0=0.8x (13 dmg), D1=0.72x (16 dmg, expected 16) |
| PASS | Weapon chassis baseStats.damageMult (1.24×) does not double-compound | D0=20, D1=20, D2=20 (expected 20 at all 3 depths) |
| PASS | Trailing modifiers/triggers never wrap and add 0 cooldown overhead | Clean=16 dmg @ 0.19s vs Trailing=16 dmg @ 0.19s (unused: 1,2,3) |
| PASS | 1,000-sample weapon fuzzer: contiguous leading locks (0..k), never penultimate/last, +2 iLvl bonus | 1,000 / 1,000 dropped weapons valid |
| PASS | Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers) | Blocks=1, P1=1x (16 dmg), P2=2x (16 dmg), Matches [P1+Trig+Multi+P2]=true |
| PASS | Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast | Blocks=1, Primary=2x Flak Canister, UnusedSlots=1 |
| PASS | Defense hard caps strictly < 100% & Tabled Boss Relics drop rate = 0% | MaxArm=90% (cap 90%), MaxEva=85% (cap 85%), BossRelic=0% (tabled) |
| PASS | PoE Evasion Entropy converges cleanly with zero unlucky hit streaks | Target=75.0% -> Observed=75.00%, MaxConsecutiveHits=1 |
| PASS | Activated Cube Synergies beat High-Output Plain (+25%+, A/S tier) & Plain beats Unactivated (+20%+) | Unact(0/9)=605 (B) < Plain(9H-O)=785 (B) < Active(9/9)=1101 (A) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=7.1 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |
| PASS | 10× Item Level vs Rarity monotonicity: iLvl(L+5, R) > iLvl(L, R+1) > iLvl(L, R) & iLvl(L+1) > iLvl(L) across all 43 archetypes | 1269/1269 deterministic comparisons strictly monotonic (iLvl 1–60) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 11/11 Relics verified level-agnostic & Legendary |
| PASS | 10× Act/Tier Level ↔ iLvl coupling: W1–5=Lv 1–10, W6–10=Lv 11–20, W21–25=Lv 41–50 | Waves 1–25 verified (W1=Lv1, W5=Lv10, W6=Lv11, W10=Lv20, W25=Lv50) · 135/135 drops matched tier iLvl |
| PASS | 10,000-stage Campaign Loot Economy: ~1.8–2.4 drops/stage, 0% tabled Legendaries & 0% tabled Relics | Mob=2.27% (0 Leg), Elite=10.1% (0 Leg), Finale=1.09 (71.6% Ace, 0% Leg, 0% Relic), Total/Stage=1.83 |
| PASS | 10× Gear-Up Curve (2.32× HP / 1.58× Dmg / 1.37× iLvl per 10 Lv): iLvl 1 falls off by Act 3 while geared builds hold | Lv1 Tabby=0.44s, iLvl1 vs Lv21 Tabby=2.4s (Geared Lv27=0.13s), iLvl1 vs Lv41 Tabby=12.7s, Naked Lv30/50 Heavy=0.88/0.35 hits, Lv20 Boss=8.9s, Lv50 Boss=6.3s (Mitigated=12.1 hits) |
| PASS | All 11 Projectile Archetypes carry distinct signature mechanics & zone radius caps hold | RVT, FLK, FLR, ARC, SAW, NAP(92->95px), GLV(+25%), MNE(50px), VTX(58->59px), MRT(3 slag, +22% Scorch), SOL(+18% Sunder, 2 wisps) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=96/SW=261 (Swarm Clear), Nova+HVY+NAP ST=44/SW=193 vs 2×HVY+RVT ST=127 & 2×HVY+SAW ST=121 |
| PASS | Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag | Solo NAP=0.999s (1.00/s), Rapid+NAP=0.741s, Multi[ARC/NAP]=0.15s/0.969s (Fast=0.794s, Slow=1.126s), Trig[RVT→ARC vs RVT→NAP]=0.205s vs 0.474s |
| PASS | Strict 10× Act-Band Weapon Slot Ladder: L1–10=3s, L21–30=4–5s, L41–50=6–7s, L61+ Pinnacle reaches 9–10s | L10=3-3s, L25=4-5s, L45=6-7s, L65 Leg max=10s (cap 10) |
| PASS | Deadeye Lens + On-Crit synergy: 0% crit parent gains nothing; Deadeye+Rivet→Crit spikes cleanly | Arc(0%crit)→CRT→SAW=61 vs Bare Arc=89 · Deadeye+RVT→CRT→SAW=206 vs Deadeye+RVT=122 |
| PASS | Sniper Choke tightens Triple Fan Boss DPS (+15%+) without collapsing 6-Way Nova ring | Tri+RVT=110 -> Choke+Tri+RVT=158 ST DPS · Choke+Nova pattern=ring |
| PASS | Heavy Drift slows rounds, extends lifetime, and strictly obeys Napalm 115px cap | Speed 469->115, Life 1.05s->3.50s, Zone 115px (<=115px) |
| PASS | Splitting Fork spikes Swarm clear & Magneto-Snare/Sky-Mine caps hold (6 vortices / 18 mines) | Fork+RVT SW=176 vs Bare=96 · Nova+VTX ST=43/SW=112 · Caps=6/18 |
| PASS | On-Expire trigger amplifies Sky-Mine & Glaive payoffs while enforcing heavy trigger cast-time drag | MNE→EXP→FLK SW=288 vs Bare MNE=180 · GLV→EXP→ARC 0.496s vs NAP 0.765s |
| PASS | Outlier Rebalance: Choked Tri-Fan beats 6-Way Nova on Boss ST & buffed On-Hit rivals Fuse | Choke+Tri+SAW=151 > Nova+HVY+SAW=65 · RVT→HIT→SAW=157 vs RVT→FUSE→SAW=163 |
| PASS | Area-Level Defense Decay: 50% Lv1 Armor & Evasion smoothly drop across Area Lv 1→41 | EVA 420: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% · ARM 140: Lv1=50% → Lv11=39% → Lv21=29% → Lv31=20% → Lv41=14% |
| PASS | Unified iLvl Slot Bands Across All Chassis Archetypes (L25=4–5s, L45=6–7s) with distinct frame DPS | All frames: L25=4-5s, L45=6-7s · 4s Bulldog ST=1375 vs 4s Sopwith ST=1221 |
| PASS | Endless Drop Density Normalization (W6+ throttled, W1–5 intact) & +15% Enemy Bullet Speed | Density[W1=1, W4=1, W6=0.56, W7=0.494, W12=0.37] · EndlessDiminish[1→0.48→0.16] · BulletSpd=1.15× |
| PASS | Strict Weapon iLvl Cap (<= monsterLevel) & Max-1 Wave Event per Stage (Act 1 clean, Act 2+ ~42%) | WeaponCapViolations=0/500 · Act1Events=0 · MaxEvents/Stage=1 · Act2–4 Stage Event Rate=42.9% |
| PASS | Canonical Act Sky Event Unlocks (Swarm deferred to Act 4+) & Event-Aware LOOT_FLOOD (>4 clean / >5 event) | A1=[] · A2=[hold_the_line,treasure_cat] · A3=[hold_the_line,treasure_cat,ace_squadron,flak_barrage] · Flood(5 clean=true, 5 ev=false, 6 ev=true) |
| PASS | Act 3 Signature Kit: Magma Mortar + Thermal Overpressure combo & Obsidian Core Mantle (+18% ARM/Hull) | Mortar SW=494 -> Thermal+MRT→EXP→NAP SW=1486 · OVP Burn +30%→+47% · Mantle ARM 280→330, Hull 186→219 |
| PASS | Act 3 Molten Core Biome (Lv 21–30, Boss Ignis) & Combo-Gated Act 1→4 Unlock Ladder | Act 3=molten_core (Lv 21–30, Boss=boss_ignis) · Unlocks A1=7 → A2=15 → A3=24 → A4=30/30 |
| PASS | Act 4 Signature Kit: Soul-Shard Lance + On-Bounce (cap 2) & Crimson Soul-Shard (Hull→ES +20% rate) | SAW ST=552 → RIC+SAW→BNC→EYE+SOL ST=2751 · 0-bounce RVT→BNC=555 <= Bare=683 · SoulShard Hull 100→85, ES 206→239 (11 relics) |
| PASS | Act 4 Ashen Sanctum (Lv 31–40, Boss Purr-dition) & Act 5+ 4-Biome Cycle (Mk.2) | A4=ashen_sanctum(Lv31–40,boss_purrdition) · Cycle: A5=twilight_airspace → A6=cinder_caverns → A7=molten_core → A8=ashen_sanctum |
| PASS | v1.7.0 Overhaul: Additive +Dmg% × Mult Penalties, Stackable Homing Cap, Diminishing Vortex, Loot Weights & Act Evaluator | HVY+HVY+2×=1.568× (exp 1.568×) · Homing=22°/44° · VTX=58→89px · AvgDrop W15.8%/M60.1%/C24.1% · Starter A1(C 0.87×)→A3(D 0.12×) |
| PASS | Zero-Dead-Slot Preset & Benchmark Integrity Audit (Act 1–6 Kits, Curated & Progression Builds) | 29/29 presets & benchmarks verified (0 unused slots, 0 warnings, 0 no-op triggers, 100% Act-unlocked & active cube synergies) |
| PASS | Targeted Drop Bias Focus, Act 2 Spider Lunge Buff & Stage 1-1 Tutorial Combo | ProjBias M85%/C7% (78% atk mods) · ModBias M85%/C7% (91% support) · DefBias C66% · SpiderLunge=40dmg · TutCombo=1blk/1trig |
| PASS | Intra-Act iLvl Variance: higher stages lean toward higher iLvls while weapons obey <= areaLevel cap | Act 3 Avg Module iLvl: 3-1=21.88 → 3-2=23.96 → 3-3=27.28 → 3-4=29.27 (3lvls/5lvls/5lvls/3lvls) · WpnViolations=0 |
| PASS | ES-Unarmored Fix, Weapon+Projectile Drought, Stage Grading, Heavy Drift & Tortie/Gilded Tuning | ES0Arm=40/60hull vs ES2000Arm=40/20hull · WpnDrought=true · ProjDrought=true · A3-1(10.6s)<A3-4(22.6s) · DriftSpd=0.45/+75ms · GildedHP=646 |

## 2. Automated Balance Alerts

- **Alert**: On-Kill underperforms On-Hit in 3-slot Swarm (516 vs 575 DPS) — consider buffing On-Kill payload multiplier.
- **Alert**: 20 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: PRC → ARC → KIL→ → PRC → FLK → KIL→ → 6× → RVT (743/s).
- **Alert**: Unused module alert: "Homing Seeker" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Dominant staple alert: "Piercing Tip" appears in 0/60 top ST and 50/60 top Swarm builds.
- **Alert**: Unused module alert: "Splitting Fork" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "On Bounce" appeared in 0 / 120 top Single-Target & Swarm builds.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **141** (A) | **195** (B) | 22.4s | 9/s | 47/65 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **102** (B) | **333** (S) | 30.9s | 5/s | 34/111 | Swarm Clear |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **57** (C) | **573** (S+) | 55.4s | 4/s | 19/191 | Swarm Clear |
| Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial) | **113** (B) | **300** (A) | 27.9s | 2/s | 38/100 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **163** (A) | **277** (A) | 19.4s | 7/s | 54/92 | Balanced |
| Mid 4s (iLvl 25) · Homing + Tri-Fan + Arc | **553** (S+) | **1270** (S+) | 5.7s | 12/s | 138/318 | Balanced |
| Mid 5s (iLvl 45) · Heavy + Rivet → On-Hit → Twin + Flak | **4084** (S+) | **11023** (S+) | 0.8s | 9/s | 817/2205 | Balanced |
| Mid 5s (iLvl 45) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **1322** (S+) | **9895** (S+) | 2.4s | 5/s | 264/1979 | Swarm Clear |
| Mid 5s (iLvl 45) · Pierce + Sawtooth → On-Kill → Nova + Flare | **739** (S+) | **36017** (S+) | 4.3s | 74/s | 148/7203 | Swarm Clear |
| Endgame 8s Boss (iLvl 65) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **49713** (S+) | **160797** (S+) | 0.1s | 14/s | 6214/20100 | Swarm Clear |
| Endgame 8s Swarm (iLvl 65) · Rapid + Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **4134** (S+) | **919162** (S+) | 0.8s | 264/s | 517/114895 | Swarm Clear |
| Mid 4s (iLvl 25) · Deadeye + Rivet → On-Crit → Sawtooth (Crit Sniper) | **1098** (S+) | **1909** (S+) | 2.9s | 6/s | 275/477 | Boss / Single |
| Mid 4s (iLvl 25) · Choke + Tri-Fan + Gyro-Glaive (Return Cut) | **740** (S+) | **1600** (S+) | 4.3s | 6/s | 185/400 | Balanced |
| Mid 5s (iLvl 45) · Drift + Magneto-Snare → On-Expire → Twin + Sky-Mine | **3024** (S+) | **8604** (S+) | 1s | 4/s | 605/1721 | Swarm Clear |
| Endgame 8s Stress (iLvl 65) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **6272** (S+) | **105038** (S+) | 0.5s | 287/s | 784/13130 | Swarm Clear |
| Act 4 Signature 6s (iLvl 37) · Deadeye + Sawtooth → On-Bounce → Twin + Soul-Shard Lance | **2533** (S+) | **7180** (S+) | 1.2s | 14/s | 422/1197 | Balanced |
| Pinnacle 10s Boss (iLvl 65) · Deadeye + Choke + Tri + Rivet → Crit → Heavy + Twin + Glaive → Expire → Saw | **484096** (S+) | **1018806** (S+) | 0s | 41/s | 48410/101881 | Balanced |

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
| 7 | RVT → EXP→ → SAW | **182** (S) | **316** (S) | 17.3s | 7/s | 61/105 | Balanced |
| 8 | HVY → RPD → RVT | **182** (S) | **182** (B) | 17.3s | 7/s | 61/61 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PRC → 3× → MNE | **83** (B) | **615** (S+) | 38s | 5/s | 28/205 | Swarm Clear |
| 2 | GLV → HIT→ → MNE | **112** (B) | **575** (S+) | 28.2s | 8/s | 37/192 | Swarm Clear |
| 3 | PRC → PRC → MNE | **56** (C) | **567** (S+) | 56.4s | 2/s | 19/189 | Swarm Clear |
| 4 | PRC → 3× → FLK | **77** (C) | **531** (S+) | 41s | 7/s | 26/177 | Swarm Clear |
| 5 | 3× → 3× → FLK | **116** (A) | **522** (S+) | 27.2s | 18/s | 39/174 | Swarm Clear |
| 6 | 3× → 3× → MNE | **107** (B) | **519** (S+) | 29.5s | 14/s | 36/173 | Swarm Clear |
| 7 | MNE → KIL→ → NAP | **34** (D) | **516** (S+) | 92.8s | 3/s | 11/172 | Swarm Clear |
| 8 | MNE → KIL→ → MNE | **45** (D) | **513** (S+) | 70.1s | 3/s | 15/171 | Swarm Clear |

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
| 1 | CRT → HVY → RPD → RPD → SOL | **11143** (S+) | **16607** (S+) | 0.3s | 11/s | 2229/3321 | Boss / Single |
| 2 | CRT → CRT → HVY → RPD → SOL | **11101** (S+) | **15655** (S+) | 0.3s | 6/s | 2220/3131 | Boss / Single |
| 3 | CRT → CRT → RPD → RPD → SOL | **10694** (S+) | **15081** (S+) | 0.3s | 12/s | 2139/3016 | Boss / Single |
| 4 | ARC → EXP→ → CRT → HVY → SOL | **10605** (S+) | **16011** (S+) | 0.3s | 10/s | 2121/3202 | Boss / Single |
| 5 | HVY → ARC → EXP→ → CRT → SOL | **10437** (S+) | **15936** (S+) | 0.3s | 9/s | 2087/3187 | Boss / Single |
| 6 | CRT → CRT → HVY → RPD → ARC | **10430** (S+) | **19189** (S+) | 0.3s | 10/s | 2086/3838 | Balanced |
| 7 | RVT → EXP→ → CRT → HVY → SOL | **10337** (S+) | **14948** (S+) | 0.3s | 10/s | 2067/2990 | Boss / Single |
| 8 | HVY → RVT → EXP→ → CRT → SOL | **10294** (S+) | **14490** (S+) | 0.3s | 9/s | 2059/2898 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PRC → ARC → KIL→ → PRC → MNE | **609** (S+) | **418864** (S+) | 5.2s | 25/s | 122/83773 | Swarm Clear |
| 2 | PRC → RVT → KIL→ → PRC → MNE | **671** (S+) | **404909** (S+) | 4.7s | 24/s | 134/80982 | Swarm Clear |
| 3 | GLV → KIL→ → DRF → PRC → MNE | **490** (S) | **319471** (S+) | 6.4s | 11/s | 98/63894 | Swarm Clear |
| 4 | GLV → KIL→ → CRT → PRC → MNE | **505** (S) | **311218** (S+) | 6.2s | 11/s | 101/62244 | Swarm Clear |
| 5 | PRC → ARC → KIL→ → PRC → FLK | **716** (S+) | **303260** (S+) | 4.4s | 29/s | 143/60652 | Swarm Clear |
| 6 | GLV → KIL→ → HVY → PRC → MNE | **499** (S) | **302269** (S+) | 6.3s | 11/s | 100/60454 | Swarm Clear |
| 7 | GLV → KIL→ → PRC → 3× → MNE | **489** (S) | **297256** (S+) | 6.5s | 28/s | 98/59451 | Swarm Clear |
| 8 | PRC → FLK → KIL→ → PRC → MNE | **575** (S+) | **293925** (S+) | 5.5s | 17/s | 115/58785 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 65 · 1540 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CRT → HVY → RVT → CRT→ → CRT → CRT → HVY → SOL | **421201** (S+) | **591342** (S+) | 0s | 8/s | 52650/73918 | Boss / Single |
| 2 | HVY → ARC → EXP→ → CRT → CRT → HVY → 3× → SOL | **403981** (S+) | **645329** (S+) | 0s | 17/s | 50498/80666 | Boss / Single |
| 3 | HVY → ARC → EXP→ → CRT → CRT → HVY → OVP → SOL | **400183** (S+) | **446638** (S+) | 0s | 9/s | 50023/55830 | Boss / Single |
| 4 | HVY → RVT → EXP→ → CRT → CRT → HVY → 3× → SOL | **394496** (S+) | **625589** (S+) | 0s | 17/s | 49312/78199 | Boss / Single |
| 5 | HVY → RVT → EXP→ → CRT → CRT → HVY → OVP → SOL | **390382** (S+) | **431261** (S+) | 0s | 9/s | 48798/53908 | Boss / Single |
| 6 | HVY → ARC → EXP→ → CRT → CRT → HVY → HVY → SOL | **387336** (S+) | **552590** (S+) | 0s | 9/s | 48417/69074 | Boss / Single |
| 7 | HVY → RVT → EXP→ → CRT → CRT → HVY → HVY → SOL | **377956** (S+) | **534583** (S+) | 0s | 9/s | 47245/66823 | Boss / Single |
| 8 | CRT → HVY → RPD → RVT → CRT→ → CRT → HVY → SOL | **377045** (S+) | **543857** (S+) | 0s | 13/s | 47131/67982 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PRC → ARC → KIL→ → PRC → FLK → KIL→ → PRC → MNE | **2243** (S+) | **66509153** (S+) | 1.4s | 139/s | 280/8313644 | Swarm Clear |
| 2 | PRC → ARC → KIL→ → PRC → MNE → KIL→ → PRC → MNE | **1946** (S+) | **58416701** (S+) | 1.6s | 121/s | 243/7302088 | Swarm Clear |
| 3 | GLV → KIL→ → PRC → FLK → KIL→ → CRT → PRC → MNE | **1778** (S+) | **57628675** (S+) | 1.8s | 59/s | 222/7203584 | Swarm Clear |
| 4 | GLV → KIL→ → PRC → FLK → KIL→ → DRF → PRC → MNE | **1760** (S+) | **54618757** (S+) | 1.8s | 59/s | 220/6827345 | Swarm Clear |
| 5 | GLV → KIL→ → PRC → FLK → KIL→ → HVY → PRC → MNE | **1773** (S+) | **54400051** (S+) | 1.8s | 59/s | 222/6800006 | Swarm Clear |
| 6 | GLV → KIL→ → PRC → MNE → KIL→ → CRT → PRC → MNE | **1640** (S+) | **53430317** (S+) | 1.9s | 55/s | 205/6678790 | Swarm Clear |
| 7 | GLV → KIL→ → PRC → MNE → KIL→ → DRF → PRC → MNE | **1625** (S+) | **50689925** (S+) | 1.9s | 54/s | 203/6336241 | Swarm Clear |
| 8 | GLV → KIL→ → HVY → PRC → MNE → KIL→ → PRC → MNE | **1614** (S+) | **50652715** (S+) | 2s | 54/s | 202/6331589 | Swarm Clear |

## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)

| Module | Kind | Top-60 ST | Top-60 Swarm | Status |
| --- | --- | --- | --- | --- |
| Rivet Bolt (`RVT`) | projectile | 31/60 | 3/60 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 0/60 | 24/60 | Swarm Specialist |
| Incendiary Flare (`FLR`) | projectile | 10/60 | 0/60 | Boss Specialist |
| Arc Spark (`ARC`) | projectile | 20/60 | 8/60 | Boss Specialist |
| Sawtooth Disc (`SAW`) | projectile | 4/60 | 2/60 | Boss Specialist |
| Napalm Canister (`NAP`) | projectile | 0/60 | 2/60 | Swarm Specialist |
| Gyro-Glaive (`GLV`) | projectile | 0/60 | 29/60 | Swarm Specialist |
| Clockwork Sky-Mine (`MNE`) | projectile | 0/60 | 43/60 | Swarm Specialist |
| Magneto-Snare (`VTX`) | projectile | 1/60 | 0/60 | Boss Specialist |
| Magma Mortar (`MGM`) | projectile | 0/60 | 2/60 | Swarm Specialist |
| Soul-Shard Lance (`SOL`) | projectile | 37/60 | 0/60 | Boss Specialist |
| Heavy Shot (`HVY`) | modifier | 38/60 | 5/60 | Boss Specialist |
| Homing Seeker (`HOM`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Piercing Tip (`PRC`) | modifier | 0/60 | 50/60 | Dominant Staple |
| Ricochet Rim (`RIC`) | modifier | 1/60 | 2/60 | Swarm Specialist |
| Rapid Fire (`RPD`) | modifier | 17/60 | 3/60 | Boss Specialist |
| Deadeye Lens (`CRT`) | modifier | 39/60 | 4/60 | Boss Specialist |
| Sniper Choke (`CHK`) | modifier | 5/60 | 3/60 | Boss Specialist |
| Heavy Drift (`DRF`) | modifier | 1/60 | 6/60 | Swarm Specialist |
| Splitting Fork (`FRK`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Thermal Overpressure (`OVP`) | modifier | 6/60 | 1/60 | Boss Specialist |
| Double Shot (`2×`) | multicast | 2/60 | 2/60 | Healthy |
| Triple Fan (`3×`) | multicast | 8/60 | 9/60 | Healthy |
| 6-Way Nova (`6×`) | multicast | 0/60 | 2/60 | Swarm Specialist |
| On Hit (`HIT→`) | trigger | 0/60 | 3/60 | Swarm Specialist |
| On Kill (`KIL→`) | trigger | 0/60 | 44/60 | Swarm Specialist |
| 0.45s Fuse (`T45→`) | trigger | 6/60 | 0/60 | Boss Specialist |
| On Crit (`CRT→`) | trigger | 11/60 | 0/60 | Boss Specialist |
| On Expire (`EXP→`) | trigger | 26/60 | 0/60 | Boss Specialist |
| On Bounce (`BNC→`) | trigger | 0/60 | 0/60 | Unused (Buff/Rework) |

## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)

> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Act 3 Lv 25 Swarm salvos (60 dmg / 1289 acc) and Act 3 Lv 30 Boss Heavy salvos (113 dmg / 1319 acc).

| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zero-Start Baseline (0 Cubes · 0 Relics) | 100+0 | 0% / 0% | **100** (D) | **100** (D) | **100** (D) | 99 | 0/0 Syn · 0 Plain | Baseline |
| Unactivated 9-Cube Synergy Grid (Ace iLvl 25 · 0/9 Active) | 278+156 | 41% / 26% | **871** (B) | **704** (B) | **783** (B) | 451 | 0/9 Syn · 0 Plain | Balanced Defense |
| High-Output Plain Grid (9 Ace Plain iLvl 25 · 0 Relics) | 211+194 | 56% / 30% | **1025** (B) | **760** (B) | **883** (B) | 431 | 0/0 Syn · 9 Plain | Balanced Defense |
| Activated Hybrid Synergy Grid (9 Ace iLvl 25 · 9/9 Active) | 384+339 | 52% / 25% | **1619** (A) | **1246** (A) | **1420** (A) | 746 | 9/9 Syn · 0 Plain | Balanced Defense |
| Synergy Master Tri-Core (9 Ace iLvl 25 · TriCore + Aegis + Baffle) | 421+457 | 60% / 31% | **2843** (S) | **2300** (S) | **2557** (S) | 1200 | 9/9 Syn · 0 Plain | Balanced Defense |
| Pure Armor Ironclad (9 Ace ARM iLvl 25 · Bulwark + Baffle + Scarf) | 145+0 | 81% / 0% | **4075** (S) | **737** (B) | **1733** (A) | 315 | 9/9 Syn · 0 Plain | Swarm Tank |
| Evasion Ghostwing (6 EVA / 3 SHD Ace iLvl 25 · Ghostwing + Dynamo + Scarf) | 100+208 | 0% / 61% | **1232** (A) | **1198** (A) | **1215** (A) | 307 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Pure Shield Dynamo (9 Ace SHD iLvl 25 · Dynamo + Aegis + Siphon) | 100+1262 | 0% / 0% | **2771** (S) | **2674** (S) | **2722** (S) | 1200 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Hull Dreadnought (6 HUL / 3 ARM Ace iLvl 25 · Rivets + Baffle + Scarf) | 1325+0 | 64% / 0% | **4880** (S) | **2973** (S) | **3809** (S) | 1770 | 9/9 Syn · 0 Plain | Balanced Defense |
| Endgame Legendary Synergy (9 Mythic iLvl 65 · TriCore + Aegis + Baffle) | 1261+1509 | 84% / 60% | **31593** (S+) | **17713** (S+) | **23656** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |

## 9. 10× Item Level vs. Rarity Power Ladder (Milestones iLvl 1–70)

> Scaling rule: **+3.2% compounding per iLvl (~+37% per 10-level Act)** vs. **~14% per Rarity step** (Standard 1.00× / Brass-Forged 1.14× / Ace-Grade 1.30× / Legendary 1.48×). Every `iLvl (L+1)` strictly beats `iLvl L`, and every `iLvl (L+5)` (+17.1%) strictly beats `+1 Rarity` (+14%). Relics remain timeless (excluded from iLvl).

| Item Level | Standard (1.00×) | Brass-Forged (1.14×) | Ace-Grade (1.30×) | Legendary (1.48×) |
| --- | --- | --- | --- | --- |
| iLvl 1 | **1.00×** (16 dmg · 65 ARM) | **1.14×** (18.2 dmg · 74 ARM) | **1.30×** (20.8 dmg · 85 ARM) | **1.48×** (23.7 dmg · 96 ARM) |
| iLvl 5 | **1.13×** (18.1 dmg · 74 ARM) | **1.29×** (20.7 dmg · 84 ARM) | **1.47×** (23.6 dmg · 96 ARM) | **1.68×** (26.9 dmg · 109 ARM) |
| iLvl 10 | **1.33×** (21.2 dmg · 86 ARM) | **1.51×** (24.2 dmg · 98 ARM) | **1.73×** (27.6 dmg · 112 ARM) | **1.97×** (31.4 dmg · 128 ARM) |
| iLvl 15 | **1.55×** (24.9 dmg · 101 ARM) | **1.77×** (28.3 dmg · 115 ARM) | **2.02×** (32.3 dmg · 131 ARM) | **2.30×** (36.8 dmg · 150 ARM) |
| iLvl 20 | **1.82×** (29.1 dmg · 118 ARM) | **2.07×** (33.2 dmg · 135 ARM) | **2.37×** (37.8 dmg · 154 ARM) | **2.69×** (43.1 dmg · 175 ARM) |
| iLvl 30 | **2.49×** (39.9 dmg · 162 ARM) | **2.84×** (45.5 dmg · 185 ARM) | **3.24×** (51.9 dmg · 211 ARM) | **3.69×** (59 dmg · 240 ARM) |
| iLvl 40 | **3.42×** (54.7 dmg · 222 ARM) | **3.89×** (62.3 dmg · 253 ARM) | **4.44×** (71.1 dmg · 289 ARM) | **5.06×** (80.9 dmg · 329 ARM) |
| iLvl 50 | **4.68×** (74.9 dmg · 304 ARM) | **5.34×** (85.4 dmg · 347 ARM) | **6.08×** (97.4 dmg · 396 ARM) | **6.93×** (110.8 dmg · 450 ARM) |
| iLvl 60 | **6.41×** (102.6 dmg · 417 ARM) | **7.31×** (117 dmg · 475 ARM) | **8.34×** (133.4 dmg · 542 ARM) | **9.49×** (151.9 dmg · 617 ARM) |
| iLvl 70 | **8.79×** (140.6 dmg · 571 ARM) | **10.02×** (160.3 dmg · 651 ARM) | **11.42×** (182.8 dmg · 743 ARM) | **13.01×** (208.1 dmg · 845 ARM) |

## 10. Simulated 5-Wave Tight Loot Economy (10,000 Sorties)

> Modeled across Waves 1–4 (24 regular mobs + 2 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **1.83** (plus **0%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (24 kills) | 2.27% | 0.54 | 78.4% | 19.6% | 2% | 0% | Boss Tier |
| Elite Ace (2 kills) | 10.1% | 0.20 | 28.5% | 52.9% | 18.6% | 0% | Boss Tier |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 28.4% | 71.6% | 0% | Boss Tier |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.09 | 15.5% | 56.1% | 28.4% | 0% | Boss Tier |
| Boss Timeless Relic Roll | 0% | 0.00 | — | — | — | 100.0% | Timeless |

## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)

> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stage 1-1 | Tabby Scout (Act 1 Start) | **Lv 1** (drops iLvl 1) | 62 HP | 14 dmg / 420 acc | Starter 3s · Std iLvl 1 | **0.4s** (141 DPS) | **100 EHP** (0 cubes) |
| Stage 1-4 | Baron von Whiskers (Act 1 Boss) | **Lv 10** (drops iLvl 10) | 3156 HP | 45 dmg / 528 acc | Act 1 3s · Brass iLvl 7 | **17.9s** (176 DPS) | **160 EHP** (3 cubes) |
| Stage 2-4 | Arachne von Silk (Act 2 Boss) | **Lv 20** (drops iLvl 20) | 8659 HP | 74 dmg / 859 acc | Act 2 4s · Brass iLvl 17 | **19.4s** (446 DPS) | **234 EHP** (4 cubes) |
| Stage 3-4 | Ignis von Vulcan (Act 3 Boss) | **Lv 30** (drops iLvl 30) | 22040 HP | 121 dmg / 1375 acc | Act 3 5s · Ace iLvl 27 | **13.3s** (1655 DPS) | **931 EHP** (6 cubes) |
| Stage 4-4 | Lord Purr-dition (Act 4 Boss) | **Lv 40** (drops iLvl 40) | 65248 HP | 226 dmg / 2411 acc | Act 4 6s · Ace iLvl 37 | **25.8s** (2533 DPS) | **1256 EHP** (7 cubes) |
| Stage 5-4 | Baron Mk.2 (Act 5 Boss) | **Lv 50** (drops iLvl 50) | 91444 HP | 282 dmg / 3292 acc | Act 5 8s · Leg iLvl 47 | **6.3s** (14603 DPS) | **3952 EHP** (9 cubes) |
