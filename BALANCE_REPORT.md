# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **1189ms** · Evaluated **6406** builds + **10,000** 5-wave loot sorties directly through the production compilers.

## Benchmark Enemy Level & HP Calibration
- **Campaign Tabby Scout (W1–5 · Lv 1)**: 74 HP
- **Campaign Calico Bomber (W2–4 · Lv 1)**: 158 HP
- **Swarm Pack Model (Lv 1)**: 5 enemies @ 112 avg HP
- **Wave 5 Boss — Baron von Whiskers (Lv 1)**: 3600 HP (**Single-Target** benchmark)
- **Wave 10 Boss — Endless Dreadnought Mk.2 (Lv 2)**: 8460 HP
- **Wave 25 Boss — Endless Dreadnought Mk.5 (Lv 5)**: 109793 HP

## 1. Automated Regression Invariants

| Status | Invariant | Details |
| --- | --- | --- |
| PASS | Parent -90% penalty inherits across Depth 0 → 1 → 2 | D0=0.1x (2 dmg), D1=0.09x (2 dmg), D2=0.198x (4 dmg) |
| PASS | Parent multicast penalty (Twin 0.85×) inherits into On-Hit child | D0=0.85x (14 dmg), D1=0.765x (17 dmg, expected 17) |
| PASS | Weapon chassis baseStats.damageMult (1.24×) does not double-compound | D0=20, D1=20, D2=20 (expected 20 at all 3 depths) |
| PASS | Trailing modifiers/triggers never wrap and add 0 cooldown overhead | Clean=16 dmg @ 0.19s vs Trailing=16 dmg @ 0.19s (unused: 1,2,3) |
| PASS | 1,000-sample weapon fuzzer: contiguous leading locks (0..k), never penultimate/last, +1 iLvl bonus | 1,000 / 1,000 dropped weapons valid |
| PASS | Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers) | Blocks=1, P1=1x (16 dmg), P2=2x (17 dmg), Matches [P1+Trig+Multi+P2]=true |
| PASS | Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast | Blocks=1, Primary=2x Flak Canister, UnusedSlots=1 |
| PASS | Defense hard caps strictly < 100% & Boss-only Relic drop <= 10% | MaxArm=90% (cap 90%), MaxEva=85% (cap 85%), BossRelic=8% |
| PASS | PoE Evasion Entropy converges cleanly with zero unlucky hit streaks | Target=75.0% -> Observed=75.00%, MaxConsecutiveHits=1 |
| PASS | Activated Cube Synergies beat unactivated grids & High-Output Plain builds reach A/S tier | Unact(0/9)=873 (B) < Plain(9H-O)=1122 (A) < Active(9/9)=1843 (A) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=7.1 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |
| PASS | Item Level vs Rarity monotonicity: iLvl(L+1, R) > iLvl(L, R+1) > iLvl(L, R) across all 39 item archetypes | 903/903 deterministic comparisons strictly monotonic (iLvl 1–8) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 9/9 Relics verified level-agnostic & Legendary |
| PASS | Boss-Tier Level ↔ iLvl coupling: W1–5=Lv 1, Endless W6–10=Lv 2, +1 every bossfight | Waves 1–25 verified (W1–5=Lv1, W6–10=Lv2, W21–25=Lv5) · 135/135 drops matched tier iLvl |
| PASS | 10,000-stage Tight Campaign Loot Economy: ~1–2 total drops/stage (0% mob Leg, per-stage diminishing) | Mob=1.77% (0 Leg), Elite=8.6%, Finale=1.06 (73.9% Ace+, 8% Act-Boss Relic), Total/Stage=1.66 |
| PASS | Gear-Up Curve (2.35× HP / 1.62× Dmg / 1.34× iLvl): iLvl 1 falls off by Act 3 while geared builds hold | Lv1 Tabby=0.58s, iLvl1 vs Act3 Tabby=3.2s (Geared Lv3=0.26s), iLvl1 vs Lv5 Tabby=17.6s, Naked Lv3/5 Heavy=0.79/0.3 hits, Lv2 Boss=15.3s, Lv5 Boss=9.2s (Mitigated=10.9 hits) |
| PASS | All 9 Projectile Archetypes carry distinct signature mechanics & zone radius caps hold | RVT, FLK, FLR, ARC, SAW, NAP(92->115px), GLV(Return +25%), MNE(Prox 50px), VTX(Pull 122->148px) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=105/SW=285 (Swarm Clear), Nova+HVY+NAP ST=44/SW=193 vs 2×HVY+RVT ST=134 & 2×HVY+SAW ST=131 |
| PASS | Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag | Solo NAP=0.999s (1.00/s), Rapid+NAP=0.741s, Multi[ARC/NAP]=0.15s/0.969s (Fast=0.794s, Slow=1.126s), Trig[RVT→ARC vs RVT→NAP]=0.23s vs 0.499s |
| PASS | Strict iLvl Weapon Slot Ladder: L1=3s, L3=4–5s, L5=6–7s, L7+ Pinnacle reaches 9–10s | L1=3-3s, L3=4-5s, L5=6-7s, L7 Leg max=10s (cap 10) |
| PASS | Deadeye Lens + On-Crit synergy: 0% crit parent gains nothing; Deadeye+Rivet→Crit spikes cleanly | Arc(0%crit)→CRT→SAW=61 vs Bare Arc=89 · Deadeye+RVT→CRT→SAW=206 vs Deadeye+RVT=122 |
| PASS | Sniper Choke tightens Triple Fan Boss DPS (+15%+) without collapsing 6-Way Nova ring | Tri+RVT=121 -> Choke+Tri+RVT=147 ST DPS · Choke+Nova pattern=ring |
| PASS | Heavy Drift slows rounds, extends lifetime, and strictly obeys Napalm 115px cap | Speed 517->239, Life 1.05s->3.88s, Zone 115px (<=115px) |
| PASS | Splitting Fork spikes Swarm clear & Magneto-Snare/Sky-Mine caps hold (6 vortices / 18 mines) | Fork+RVT SW=149 vs Bare=96 · Nova+VTX ST=43/SW=112 · Caps=6/18 |
| PASS | On-Expire trigger amplifies Sky-Mine & Glaive payoffs while enforcing heavy trigger cast-time drag | MNE→EXP→FLK SW=288 vs Bare MNE=180 · GLV→EXP→ARC 0.496s vs NAP 0.765s |
| PASS | Outlier Rebalance: Choked Tri-Fan beats 6-Way Nova on Boss ST & buffed On-Hit rivals Fuse | Choke+Tri+SAW=145 > Nova+HVY+SAW=65 · RVT→HIT→SAW=144 vs RVT→FUSE→SAW=148 |
| PASS | Area-Level Defense Decay: 50% Lv1 Armor & Evasion smoothly drop across Area Lv 1→5 | EVA 420: Lv1=50% → Lv2=38% → Lv3=28% → Lv4=19% → Lv5=13% · ARM 140: Lv1=50% → Lv2=38% → Lv3=27% → Lv4=19% → Lv5=13% |
| PASS | Unified iLvl Slot Bands Across All Chassis Archetypes (L3=4–5s, L5=6–7s) with distinct frame DPS | All frames: L3=4-5s, L5=6-7s · 4s Bulldog ST=933 vs 4s Sopwith ST=835 |
| PASS | Endless Drop Density Normalization (W6+ throttled, W1–5 intact) & +15% Enemy Bullet Speed | Density[W1=1, W4=1, W6=0.56, W7=0.494, W12=0.37] · EndlessDiminish[1→0.35→0.08] · BulletSpd=1.15× |
| PASS | Strict Weapon iLvl Cap (<= monsterLevel) & Max-1 Wave Event per Stage (Act 1 clean, Act 2+ rare) | WeaponCapViolations=0/500 · Act1Events=0 · MaxEvents/Stage=1 · Act2–4 Stage Event Rate=23.3% |

## 2. Automated Balance Alerts

- **Alert**: On-Kill underperforms On-Hit in 3-slot Swarm (406 vs 553 DPS) — consider buffing On-Kill payload multiplier.
- **Alert**: 113 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: GLV → KIL→ → 6× → PRC → MNE → KIL→ → 6× → ARC (1154/s).
- **Alert**: Unused module alert: "Homing Seeker" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Dominant staple alert: "Piercing Tip" appears in 0/60 top ST and 52/60 top Swarm builds.
- **Alert**: Unused module alert: "Ricochet Rim" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "Sniper Choke" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "Splitting Fork" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "0.45s Fuse" appeared in 0 / 120 top Single-Target & Swarm builds.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **128** (A) | **176** (B) | 28.1s | 8/s | 43/59 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **109** (B) | **359** (S) | 33s | 5/s | 36/120 | Swarm Clear |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **57** (C) | **430** (S) | 63.2s | 4/s | 19/143 | Swarm Clear |
| Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial) | **122** (A) | **323** (S) | 29.5s | 2/s | 41/108 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **148** (A) | **251** (A) | 24.3s | 6/s | 49/84 | Balanced |
| Mid 4s (iLvl 3) · Homing + Tri-Fan + Arc | **597** (S+) | **1186** (S) | 6s | 12/s | 149/297 | Balanced |
| Mid 5s (iLvl 5) · Heavy + Rivet → On-Hit → Twin + Flak | **2781** (S+) | **7540** (S+) | 1.3s | 9/s | 556/1508 | Balanced |
| Mid 5s (iLvl 5) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **1122** (S+) | **7289** (S+) | 3.2s | 5/s | 224/1458 | Swarm Clear |
| Mid 5s (iLvl 5) · Pierce + Sawtooth → On-Kill → Nova + Flare | **538** (S+) | **32565** (S+) | 6.7s | 73/s | 108/6513 | Swarm Clear |
| Endgame 8s Boss (iLvl 7) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **48296** (S+) | **160293** (S+) | 0.1s | 13/s | 6037/20037 | Swarm Clear |
| Endgame 8s Swarm (iLvl 7) · Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **2045** (S+) | **590331** (S+) | 1.8s | 161/s | 292/84333 | Swarm Clear |
| Mid 4s (iLvl 3) · Deadeye + Rivet → On-Crit → Sawtooth (Crit Sniper) | **805** (S+) | **1388** (S+) | 4.5s | 6/s | 201/347 | Boss / Single |
| Mid 4s (iLvl 3) · Choke + Tri-Fan + Gyro-Glaive (Return Cut) | **626** (S+) | **1355** (S+) | 5.8s | 6/s | 157/339 | Balanced |
| Mid 5s (iLvl 5) · Drift + Magneto-Snare → On-Expire → Twin + Sky-Mine | **2312** (S+) | **6907** (S+) | 1.6s | 4/s | 462/1381 | Swarm Clear |
| Endgame 8s Stress (iLvl 7) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **13641** (S+) | **239036** (S+) | 0.3s | 260/s | 1705/29880 | Swarm Clear |
| Pinnacle 10s Boss (iLvl 7) · Deadeye + Choke + Tri + Rivet → Crit → Heavy + Twin + Glaive → Expire → Saw | **291414** (S+) | **614557** (S+) | 0s | 37/s | 29141/61456 | Balanced |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 3780 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | RPD → RPD → FLR | **196** (S) | **309** (A) | 18.4s | 8/s | 65/103 | Balanced |
| 2 | CRT → RPD → RVT | **190** (S) | **190** (B) | 18.9s | 7/s | 63/63 | Boss / Single |
| 3 | RVT → EXP→ → FLR | **187** (S) | **243** (A) | 19.3s | 8/s | 62/81 | Boss / Single |
| 4 | ARC → EXP→ → FLR | **185** (S) | **300** (A) | 19.5s | 8/s | 62/100 | Balanced |
| 5 | RVT → EXP→ → SAW | **182** (S) | **316** (S) | 19.8s | 7/s | 61/105 | Balanced |
| 6 | HVY → RPD → RVT | **182** (S) | **182** (B) | 19.8s | 7/s | 61/61 | Boss / Single |
| 7 | ARC → EXP→ → SAW | **180** (S) | **367** (S) | 20s | 7/s | 60/122 | Balanced |
| 8 | HVY → RPD → FLR | **170** (S) | **258** (A) | 21.2s | 5/s | 57/86 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PRC → 3× → MNE | **87** (B) | **646** (S+) | 41.4s | 5/s | 29/215 | Swarm Clear |
| 2 | 3× → 3× → MNE | **124** (A) | **599** (S+) | 29s | 14/s | 41/200 | Swarm Clear |
| 3 | 3× → 3× → FLK | **127** (A) | **570** (S+) | 28.3s | 18/s | 42/190 | Swarm Clear |
| 4 | PRC → PRC → MNE | **56** (C) | **567** (S+) | 64.3s | 2/s | 19/189 | Swarm Clear |
| 5 | PRC → 3× → FLK | **82** (B) | **565** (S+) | 43.9s | 7/s | 27/188 | Swarm Clear |
| 6 | GLV → HIT→ → MNE | **108** (B) | **553** (S+) | 33.3s | 8/s | 36/184 | Swarm Clear |
| 7 | 3× → 3× → SAW | **155** (A) | **548** (S+) | 23.2s | 16/s | 52/183 | Swarm Clear |
| 8 | DRF → PRC → MNE | **72** (C) | **545** (S+) | 50s | 2/s | 24/182 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 6× → NAP | **13** (D) | **61** (D) | 276.9s | 13/s | 4/20 | Swarm Clear |
| 2 | 6× → 6× → VTX | **16** (D) | **43** (D) | 225s | 20/s | 5/14 | Swarm Clear |
| 3 | 6× → 6× → MNE | **17** (D) | **148** (B) | 211.8s | 21/s | 6/49 | Swarm Clear |
| 4 | 6× → 6× → FLR | **19** (D) | **80** (D) | 189.5s | 27/s | 6/27 | Swarm Clear |
| 5 | 6× → 6× → ARC | **20** (D) | **100** (C) | 180s | 31/s | 7/33 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 5 · 1350 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | CRT → HVY → HVY → RPD → RVT | **7131** (S+) | **7131** (S+) | 0.5s | 8/s | 1426/1426 | Boss / Single |
| 2 | HVY → HVY → HVY → HVY → FLR | **7117** (S+) | **10366** (S+) | 0.5s | 3/s | 1423/2073 | Boss / Single |
| 3 | CRT → HVY → HVY → HVY → RVT | **6811** (S+) | **6811** (S+) | 0.5s | 4/s | 1362/1362 | Boss / Single |
| 4 | CRT → CRT → HVY → HVY → FLR | **6788** (S+) | **7376** (S+) | 0.5s | 4/s | 1358/1475 | Boss / Single |
| 5 | CRT → HVY → HVY → HVY → FLR | **6758** (S+) | **8305** (S+) | 0.5s | 3/s | 1352/1661 | Boss / Single |
| 6 | CRT → CRT → HVY → RPD → ARC | **6646** (S+) | **12226** (S+) | 0.5s | 10/s | 1329/2445 | Balanced |
| 7 | HVY → HVY → HVY → HVY → VTX | **6624** (S+) | **11166** (S+) | 0.5s | 2/s | 1325/2233 | Boss / Single |
| 8 | CRT → CRT → HVY → RPD → FLR | **6555** (S+) | **7245** (S+) | 0.5s | 7/s | 1311/1449 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PRC → ARC → KIL→ → PRC → MNE | **449** (S) | **220926** (S+) | 8s | 24/s | 90/44185 | Swarm Clear |
| 2 | PRC → RVT → KIL→ → PRC → MNE | **488** (S) | **213287** (S+) | 7.4s | 23/s | 98/42657 | Swarm Clear |
| 3 | GLV → KIL→ → 6× → PRC → MNE | **342** (S) | **183466** (S+) | 10.5s | 43/s | 68/36693 | Swarm Clear |
| 4 | GLV → KIL→ → PRC → 3× → MNE | **361** (S) | **168143** (S+) | 10s | 24/s | 72/33629 | Swarm Clear |
| 5 | PRC → ARC → KIL→ → PRC → FLK | **526** (S+) | **160039** (S+) | 6.8s | 28/s | 105/32008 | Swarm Clear |
| 6 | PRC → FLK → KIL→ → PRC → MNE | **421** (S) | **155871** (S+) | 8.6s | 17/s | 84/31174 | Swarm Clear |
| 7 | GLV → KIL→ → DRF → PRC → MNE | **368** (S) | **155334** (S+) | 9.8s | 10/s | 74/31067 | Swarm Clear |
| 8 | PRC → RVT → KIL→ → PRC → FLK | **569** (S+) | **153096** (S+) | 6.3s | 27/s | 114/30619 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 7 · 1260 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | HVY → HVY → HVY → HVY → HVY → HVY → HVY → NAP | **477333** (S+) | **991583** (S+) | 0s | 1/s | 59667/123948 | Balanced |
| 2 | HVY → HVY → HVY → HVY → HVY → HVY → HVY → VTX | **468872** (S+) | **779806** (S+) | 0s | 2/s | 58609/97476 | Boss / Single |
| 3 | HVY → HVY → HVY → HVY → HVY → HVY → HVY → FLR | **443303** (S+) | **628113** (S+) | 0s | 3/s | 55413/78514 | Boss / Single |
| 4 | HVY → HVY → HVY → HVY → HVY → HVY → HVY → SAW | **413741** (S+) | **878676** (S+) | 0s | 2/s | 51718/109835 | Balanced |
| 5 | CRT → HVY → HVY → HVY → HVY → HVY → HVY → FLR | **410203** (S+) | **477219** (S+) | 0s | 3/s | 51275/59652 | Boss / Single |
| 6 | HVY → HVY → HVY → HVY → HVY → HVY → DRF → NAP | **410114** (S+) | **1038939** (S+) | 0s | 1/s | 51264/129867 | Balanced |
| 7 | HVY → HVY → HVY → HVY → HVY → HVY → DRF → VTX | **402845** (S+) | **723697** (S+) | 0s | 2/s | 50356/90462 | Boss / Single |
| 8 | CRT → HVY → HVY → HVY → HVY → HVY → HVY → RVT | **395769** (S+) | **395769** (S+) | 0s | 3/s | 49471/49471 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → PRC → FLK → KIL→ → 6× → PRC → MNE | **1201** (S) | **27717693** (S+) | 3s | 280/s | 150/3464712 | Swarm Clear |
| 2 | GLV → KIL→ → PRC → MNE → KIL→ → 6× → PRC → MNE | **1113** (S) | **25810922** (S+) | 3.2s | 259/s | 139/3226365 | Swarm Clear |
| 3 | GLV → KIL→ → 6× → PRC → MNE → KIL→ → PRC → MNE | **1053** (S) | **25111733** (S+) | 3.4s | 228/s | 132/3138967 | Swarm Clear |
| 4 | PRC → ARC → KIL→ → PRC → MNE → KIL→ → PRC → MNE | **1328** (S) | **22628809** (S+) | 2.7s | 117/s | 166/2828601 | Swarm Clear |
| 5 | GLV → KIL→ → PRC → FLK → KIL→ → PRC → 3× → MNE | **1224** (S) | **22421613** (S+) | 2.9s | 148/s | 153/2802702 | Swarm Clear |
| 6 | GLV → KIL→ → PRC → FLK → KIL→ → DRF → PRC → MNE | **1233** (S) | **22129522** (S+) | 2.9s | 58/s | 154/2766190 | Swarm Clear |
| 7 | GLV → KIL→ → PRC → FLK → KIL→ → HVY → PRC → MNE | **1233** (S) | **21571921** (S+) | 2.9s | 58/s | 154/2696490 | Swarm Clear |
| 8 | GLV → KIL→ → PRC → FLK → KIL→ → CRT → PRC → MNE | **1236** (S) | **21062518** (S+) | 2.9s | 58/s | 155/2632815 | Swarm Clear |

## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)

| Module | Kind | Top-60 ST | Top-60 Swarm | Status |
| --- | --- | --- | --- | --- |
| Rivet Bolt (`RVT`) | projectile | 21/60 | 2/60 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 0/60 | 23/60 | Swarm Specialist |
| Incendiary Flare (`FLR`) | projectile | 22/60 | 0/60 | Boss Specialist |
| Arc Spark (`ARC`) | projectile | 7/60 | 5/60 | Healthy |
| Sawtooth Disc (`SAW`) | projectile | 9/60 | 6/60 | Healthy |
| Napalm Canister (`NAP`) | projectile | 4/60 | 0/60 | Boss Specialist |
| Gyro-Glaive (`GLV`) | projectile | 0/60 | 30/60 | Swarm Specialist |
| Clockwork Sky-Mine (`MNE`) | projectile | 0/60 | 42/60 | Swarm Specialist |
| Magneto-Snare (`VTX`) | projectile | 6/60 | 0/60 | Boss Specialist |
| Heavy Shot (`HVY`) | modifier | 45/60 | 5/60 | Boss Specialist |
| Homing Seeker (`HOM`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Piercing Tip (`PRC`) | modifier | 0/60 | 52/60 | Dominant Staple |
| Ricochet Rim (`RIC`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Rapid Fire (`RPD`) | modifier | 17/60 | 3/60 | Boss Specialist |
| Deadeye Lens (`CRT`) | modifier | 23/60 | 3/60 | Boss Specialist |
| Sniper Choke (`CHK`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Heavy Drift (`DRF`) | modifier | 10/60 | 7/60 | Healthy |
| Splitting Fork (`FRK`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Double Shot (`2×`) | multicast | 1/60 | 7/60 | Swarm Specialist |
| Triple Fan (`3×`) | multicast | 7/60 | 14/60 | Swarm Specialist |
| 6-Way Nova (`6×`) | multicast | 0/60 | 9/60 | Swarm Specialist |
| On Hit (`HIT→`) | trigger | 0/60 | 3/60 | Swarm Specialist |
| On Kill (`KIL→`) | trigger | 0/60 | 40/60 | Swarm Specialist |
| 0.45s Fuse (`T45→`) | trigger | 0/60 | 0/60 | Unused (Buff/Rework) |
| On Crit (`CRT→`) | trigger | 1/60 | 0/60 | Boss Specialist |
| On Expire (`EXP→`) | trigger | 9/60 | 0/60 | Boss Specialist |

## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)

> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Endless Tier 3 Swarm salvos (68 dmg / 1207 acc) and Tier 3 Boss Heavy salvos (126 dmg / 1365 acc).

| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zero-Start Baseline (0 Cubes · 0 Relics) | 100+0 | 0% / 0% | **100** (D) | **100** (D) | **100** (D) | 99 | 0/0 Syn · 0 Plain | Baseline |
| Unactivated 9-Cube Synergy Grid (Ace iLvl 3 · 0/9 Active) | 250+158 | 40% / 25% | **1064** (B) | **716** (B) | **873** (B) | 430 | 0/9 Syn · 0 Plain | Balanced Defense |
| High-Output Plain Grid (9 Ace Plain iLvl 3 · 0 Relics) | 193+198 | 55% / 29% | **1465** (A) | **860** (A) | **1122** (A) | 432 | 0/0 Syn · 9 Plain | Swarm Tank |
| Activated Hybrid Synergy Grid (9 Ace iLvl 3 · 9/9 Active) | 344+343 | 51% / 24% | **2373** (A) | **1431** (A) | **1843** (A) | 723 | 9/9 Syn · 0 Plain | Swarm Tank |
| Synergy Master Tri-Core (9 Ace iLvl 3 · TriCore + Aegis + Baffle) | 377+462 | 60% / 31% | **5142** (S) | **2866** (S) | **3839** (S) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |
| Pure Armor Ironclad (9 Ace ARM iLvl 3 · Bulwark + Baffle + Scarf) | 145+0 | 80% / 0% | **4075** (S) | **587** (B) | **1547** (A) | 297 | 9/9 Syn · 0 Plain | Swarm Tank |
| Evasion Ghostwing (6 EVA / 3 SHD Ace iLvl 3 · Ghostwing + Dynamo + Scarf) | 100+210 | 0% / 62% | **1588** (A) | **1399** (A) | **1491** (A) | 309 | 9/9 Syn · 0 Plain | Balanced Defense |
| Pure Shield Dynamo (9 Ace SHD iLvl 3 · Dynamo + Aegis + Siphon) | 100+1278 | 0% / 0% | **3623** (S) | **3525** (S+) | **3574** (S) | 1200 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Hull Dreadnought (6 HUL / 3 ARM Ace iLvl 3 · Rivets + Baffle + Scarf) | 1145+0 | 63% / 0% | **4084** (S) | **2354** (S) | **3101** (S) | 1528 | 9/9 Syn · 0 Plain | Swarm Tank |
| Endgame Legendary Synergy (9 Mythic iLvl 7 · TriCore + Aegis + Baffle) | 1003+1418 | 82% / 58% | **58093** (S+) | **21441** (S+) | **35293** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |

## 9. Item Level vs. Rarity Power Ladder (iLvl 1–10)

> Scaling rule: **+20% compounding per iLvl** vs. **~14% per Rarity step** (Standard 1.00× / Brass-Forged 1.14× / Ace-Grade 1.30× / Legendary 1.48×). Every `iLvl (L+1)` item of rarity `R` strictly beats both `iLvl L` of rarity `R` (+20%) and `iLvl L` of rarity `R+1` (+5.2%–5.4%). Relics remain timeless (excluded from iLvl).

| Item Level | Standard (1.00×) | Brass-Forged (1.14×) | Ace-Grade (1.30×) | Legendary (1.48×) |
| --- | --- | --- | --- | --- |
| iLvl 1 | **1.00×** (16 dmg · 65 ARM) | **1.14×** (18 dmg · 74 ARM) | **1.30×** (21 dmg · 85 ARM) | **1.48×** (24 dmg · 96 ARM) |
| iLvl 2 | **1.34×** (21 dmg · 87 ARM) | **1.53×** (24 dmg · 99 ARM) | **1.74×** (28 dmg · 113 ARM) | **1.98×** (32 dmg · 129 ARM) |
| iLvl 3 | **1.80×** (29 dmg · 117 ARM) | **2.05×** (33 dmg · 133 ARM) | **2.33×** (37 dmg · 152 ARM) | **2.66×** (43 dmg · 173 ARM) |
| iLvl 4 | **2.41×** (38 dmg · 156 ARM) | **2.74×** (44 dmg · 178 ARM) | **3.13×** (50 dmg · 203 ARM) | **3.56×** (57 dmg · 231 ARM) |
| iLvl 5 | **3.22×** (52 dmg · 210 ARM) | **3.68×** (59 dmg · 239 ARM) | **4.19×** (67 dmg · 272 ARM) | **4.77×** (76 dmg · 310 ARM) |
| iLvl 6 | **4.32×** (69 dmg · 281 ARM) | **4.93×** (79 dmg · 320 ARM) | **5.62×** (90 dmg · 365 ARM) | **6.39×** (102 dmg · 416 ARM) |
| iLvl 7 | **5.79×** (93 dmg · 376 ARM) | **6.60×** (106 dmg · 429 ARM) | **7.53×** (120 dmg · 489 ARM) | **8.57×** (137 dmg · 557 ARM) |
| iLvl 8 | **7.76×** (124 dmg · 504 ARM) | **8.84×** (142 dmg · 575 ARM) | **10.09×** (161 dmg · 656 ARM) | **11.48×** (184 dmg · 746 ARM) |
| iLvl 9 | **10.40×** (166 dmg · 676 ARM) | **11.85×** (190 dmg · 770 ARM) | **13.51×** (216 dmg · 878 ARM) | **15.39×** (246 dmg · 1000 ARM) |
| iLvl 10 | **13.93×** (223 dmg · 905 ARM) | **15.88×** (254 dmg · 1032 ARM) | **18.11×** (290 dmg · 1177 ARM) | **20.62×** (330 dmg · 1340 ARM) |

## 10. Simulated 5-Wave Tight Loot Economy (10,000 Sorties)

> Modeled across Waves 1–4 (24 regular mobs + 2 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **1.66** (plus **8%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (24 kills) | 1.77% | 0.42 | 78.2% | 19.9% | 1.9% | 0% | Boss Tier |
| Elite Ace (2 kills) | 8.6% | 0.17 | 28% | 53.6% | 16% | 2.4% | Boss Tier |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 26.1% | 61.7% | 12.2% | Boss Tier |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.06 | 14.2% | 54.7% | 26.5% | 4.6% | Boss Tier |
| Boss Timeless Relic Roll | 8% | 0.08 | — | — | — | 100.0% | Timeless |

## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)

> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Waves 1–4 | Tabby Scout (Campaign) | **Lv 1** (drops iLvl 1) | 74 HP | 14 dmg / 420 acc | Starter 3s · Std iLvl 1 | **0.6s** (128 DPS) | **100 EHP** (0 cubes) |
| Wave 5 | Baron von Whiskers (Boss 1) | **Lv 1** (drops iLvl 1) | 3600 HP | 48 dmg / 520 acc | Campaign 4s · Brass iLvl 1 | **17.1s** (210 DPS) | **148 EHP** (3 cubes) |
| Waves 6–10 | Dreadnought Mk.2 (Endless Boss 2) | **Lv 2** (drops iLvl 2) | 8460 HP | 78 dmg / 842 acc | Endless 5s · Ace iLvl 2 | **15.3s** (554 DPS) | **512 EHP** (6 cubes) |
| Waves 11–15 | Dreadnought Mk.3 (Endless Boss 3) | **Lv 3** (drops iLvl 3) | 19881 HP | 126 dmg / 1365 acc | Endless 6s · Ace iLvl 3 | **15.0s** (1329 DPS) | **1851 EHP** (9 cubes) |
| Waves 21–25 | Dreadnought Mk.5 (Endless Boss 5) | **Lv 5** (drops iLvl 5) | 109793 HP | 331 dmg / 3581 acc | Endgame 8s · Leg iLvl 5 | **9.2s** (11996 DPS) | **4174 EHP** (9 cubes) |
