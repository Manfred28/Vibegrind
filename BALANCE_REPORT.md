# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **675ms** · Evaluated **2850** builds + **10,000** 5-wave loot sorties directly through the production compilers.

## Benchmark Enemy Level & HP Calibration
- **Wave 1 Tabby Scout (Lv 1)**: 46 HP
- **Wave 3 Calico Bomber (Lv 3)**: 159 HP
- **Swarm Pack Model (Lv 3)**: 5 enemies @ 120 avg HP
- **Wave 5 Boss — Baron von Whiskers (Lv 7)**: 2747 HP (**Single-Target** benchmark)
- **Wave 10 Boss — Endless Dreadnought Placeholder (Lv 12)**: 33590 HP

## 1. Automated Regression Invariants

| Status | Invariant | Details |
| --- | --- | --- |
| PASS | Parent -90% penalty inherits across Depth 0 → 1 → 2 | D0=0.1x (2 dmg), D1=0.075x (2 dmg), D2=0.165x (4 dmg) |
| PASS | Parent multicast penalty (Twin 0.85×) inherits into On-Hit child | D0=0.85x (14 dmg), D1=0.6375x (14 dmg, expected 14) |
| PASS | Weapon chassis baseStats.damageMult (1.24×) does not double-compound | D0=20, D1=20, D2=20 (expected 20 at all 3 depths) |
| PASS | Trailing modifiers/triggers never wrap and add 0 cooldown overhead | Clean=16 dmg @ 0.14s vs Trailing=16 dmg @ 0.14s (unused: 1,2,3) |
| PASS | 1,000-sample weapon drop fuzzer: zero unusable trailing locks & <= 3 locks | 1,000 / 1,000 dropped weapons valid |
| PASS | Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers) | Blocks=1, P1=1x (16 dmg), P2=2x (14 dmg), Matches [P1+Trig+Multi+P2]=true |
| PASS | Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast | Blocks=1, Primary=2x Flak Canister, UnusedSlots=1 |
| PASS | Defense hard caps strictly < 100% & Boss-only Relic drop <= 10% | MaxArm=90% (cap 90%), MaxEva=85% (cap 85%), BossRelic=8% |
| PASS | PoE Evasion Entropy converges cleanly with zero unlucky hit streaks | Target=75.0% -> Observed=75.00%, MaxConsecutiveHits=1 |
| PASS | Activated Cube Synergies beat unactivated grids & High-Output Plain builds reach A/S tier | Unact(0/9)=1427 (A) < Plain(9H-O)=2293 (A) < Active(9/9)=3402 (S) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=7.1 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |
| PASS | Item Level vs Rarity monotonicity: iLvl(L+1, R) > iLvl(L, R+1) > iLvl(L, R) across all 27 item archetypes | 651/651 deterministic comparisons strictly monotonic (iLvl 1–8) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 9/9 Relics verified level-agnostic & Legendary |
| PASS | Enemy Level ↔ Item Level coupling: Regular=W, Elite=W+1, Boss=W+2 inherited by all gear drops | Waves 1–10 verified · 90/90 rolled Weapons/Modules/Cubes matched enemy level |
| PASS | 10,000-sortie Tight Loot Economy: ~5% mobs (0% Leg), ~25% elites, 1–2 boss drops (high Ace+) | Mob=5.24% (0 Leg), Elite=24.6%, Boss=1.34 (73.8% Ace+, 8.27% Relic), Total/5W=3.60 |
| PASS | Multi-level Offense & Defense scaling sanity (Lv 1 Starter -> Lv 7 Baron -> Lv 12 Endless) | Lv1 Tabby=0.47s, Lv7 Baron=4.3s (35.7 heavy hits EHP), Lv12 Endless=2.8s (85.5 heavy hits EHP) |
| PASS | All 6 Projectile Archetypes carry distinct signature mechanics & Napalm radius cap <= 115px | RVT(Crit 22%), FLK(Airburst 68px+4shrap), FLR(Ignite 55%/s), ARC(Chain×2), SAW(Bounce+20%), NAP(Zone 84px -> iLvl12 94px) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=111/SW=288 (Swarm Clear), Nova+HVY+NAP ST=83/SW=367 vs 2×HVY+RVT ST=163 & 2×HVY+SAW ST=172 |

## 2. Automated Balance Alerts

- **Alert**: On-Kill underperforms On-Hit in 3-slot Swarm (286 vs 295 DPS) — consider buffing On-Kill payload multiplier.
- **Alert**: 1 Standard 3-slot combo(s) hit S+ Single-Target (>240 DPS / <6s Boss TTK); top: 6× → 3× → SAW (246 DPS).
- **Alert**: 274 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: 6× → PRC → 3× → FLK → KIL→ → 6× → 3× → ARC (2020/s).
- **Alert**: Unused module alert: "Napalm Canister" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Dominant staple alert: "Brass Nova" appears in 43/60 top ST and 52/60 top Swarm builds.
- **Alert**: Unused module alert: "On-Hit Detonator" appeared in 0 / 120 top Single-Target & Swarm builds.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **97** (B) | **130** (C) | 28.3s | 6/s | 32/43 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **143** (A) | **471** (S+) | 19.2s | 6/s | 48/157 | Swarm Clear |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **48** (D) | **347** (S) | 57.2s | 3/s | 16/116 | Swarm Clear |
| Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial) | **129** (A) | **340** (S) | 21.3s | 5/s | 43/113 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **104** (B) | **177** (B) | 26.4s | 4/s | 35/59 | Balanced |
| Mid 4s (iLvl 3) · Homing + Tri-Fan + Arc | **455** (S) | **921** (S) | 6s | 14/s | 114/230 | Balanced |
| Mid 5s (iLvl 5) · Heavy + Rivet → On-Hit → Twin + Flak | **642** (S+) | **1583** (S+) | 4.3s | 6/s | 128/317 | Balanced |
| Mid 5s (iLvl 5) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **418** (S) | **3806** (S+) | 6.6s | 9/s | 84/761 | Swarm Clear |
| Mid 5s (iLvl 5) · Pierce + Sawtooth → On-Kill → Nova + Flare | **213** (A) | **11400** (S+) | 12.9s | 48/s | 43/2280 | Swarm Clear |
| Endgame 8s Boss (iLvl 7) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **4379** (S+) | **13257** (S+) | 0.6s | 10/s | 547/1657 | Balanced |
| Endgame 8s Swarm (iLvl 7) · Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **517** (B) | **95578** (S+) | 5.3s | 109/s | 74/13654 | Swarm Clear |
| Endgame 8s Stress (iLvl 7) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **1718** (S+) | **24668** (S+) | 1.6s | 127/s | 215/3084 | Swarm Clear |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 1116 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 3× → SAW | **246** (S+) | **1019** (S+) | 11.2s | 36/s | 82/340 | Swarm Clear |
| 2 | HVY → RPD → RVT | **229** (S) | **229** (A) | 12s | 8/s | 76/76 | Boss / Single |
| 3 | 6× → HOM → SAW | **226** (S) | **586** (S+) | 12.2s | 14/s | 75/195 | Swarm Clear |
| 4 | HVY → RPD → ARC | **220** (S) | **404** (S) | 12.5s | 9/s | 73/135 | Balanced |
| 5 | RPD → RPD → FLR | **213** (S) | **337** (S) | 12.9s | 9/s | 71/112 | Balanced |
| 6 | HVY → RPD → FLR | **208** (S) | **321** (S) | 13.2s | 6/s | 69/107 | Balanced |
| 7 | RPD → 2× → ARC | **206** (S) | **425** (S) | 13.3s | 18/s | 69/142 | Balanced |
| 8 | HVY → HVY → FLR | **205** (S) | **303** (A) | 13.4s | 4/s | 68/101 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 3× → SAW | **246** (S+) | **1019** (S+) | 11.2s | 36/s | 82/340 | Swarm Clear |
| 2 | 6× → 3× → FLK | **129** (A) | **957** (S+) | 21.3s | 39/s | 43/319 | Swarm Clear |
| 3 | 6× → PRC → FLK | **67** (C) | **926** (S+) | 41s | 15/s | 22/309 | Swarm Clear |
| 4 | 6× → 2× → SAW | **194** (S) | **806** (S+) | 14.2s | 26/s | 65/269 | Swarm Clear |
| 5 | 6× → PRC → SAW | **127** (A) | **802** (S+) | 21.6s | 14/s | 42/267 | Swarm Clear |
| 6 | 6× → 2× → FLK | **103** (B) | **762** (S+) | 26.7s | 29/s | 34/254 | Swarm Clear |
| 7 | 6× → 6× → SAW | **183** (S) | **758** (S+) | 15s | 33/s | 61/253 | Swarm Clear |
| 8 | PRC → 3× → FLK | **105** (B) | **726** (S+) | 26.2s | 9/s | 35/242 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | ARC → KIL→ → NAP | **37** (D) | **171** (B) | 74.2s | 3/s | 12/57 | Swarm Clear |
| 2 | ARC → KIL→ → SAW | **37** (D) | **148** (B) | 74.2s | 3/s | 12/49 | Swarm Clear |
| 3 | ARC → KIL→ → FLK | **41** (D) | **165** (B) | 67s | 3/s | 14/55 | Swarm Clear |
| 4 | FLK → KIL→ → NAP | **41** (D) | **286** (A) | 67s | 3/s | 14/95 | Swarm Clear |
| 5 | FLK → KIL→ → SAW | **41** (D) | **256** (A) | 67s | 3/s | 14/85 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 5 · 882 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → HVY → 3× → HOM → SAW | **4028** (S+) | **9122** (S+) | 0.7s | 44/s | 806/1824 | Balanced |
| 2 | 6× → 6× → HVY → HOM → SAW | **3365** (S+) | **7620** (S+) | 0.8s | 40/s | 673/1524 | Balanced |
| 3 | 6× → HVY → 3× → HOM → FLR | **3207** (S+) | **5638** (S+) | 0.9s | 51/s | 641/1128 | Balanced |
| 4 | 6× → RPD → 3× → HOM → SAW | **3155** (S+) | **7146** (S+) | 0.9s | 55/s | 631/1429 | Balanced |
| 5 | 6× → HVY → 2× → HOM → SAW | **3149** (S+) | **7130** (S+) | 0.9s | 31/s | 630/1426 | Balanced |
| 6 | 6× → 3× → SAW → T45→ → SAW | **2984** (S+) | **7928** (S+) | 0.9s | 60/s | 597/1586 | Balanced |
| 7 | 6× → RIC → 3× → HOM → SAW | **2977** (S+) | **9279** (S+) | 0.9s | 45/s | 595/1856 | Swarm Clear |
| 8 | 6× → HVY → HVY → 3× → SAW | **2954** (S+) | **12247** (S+) | 0.9s | 43/s | 591/2449 | Swarm Clear |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → PRC → PRC → 3× → FLK | **691** (S+) | **21473** (S+) | 4s | 48/s | 138/4295 | Swarm Clear |
| 2 | 6× → HVY → PRC → 3× → FLK | **1029** (S+) | **21083** (S+) | 2.7s | 47/s | 206/4217 | Swarm Clear |
| 3 | SAW → KIL→ → 6× → PRC → FLK | **189** (B) | **19904** (S+) | 14.5s | 22/s | 38/3981 | Swarm Clear |
| 4 | 6× → SAW → KIL→ → 6× → SAW | **316** (A) | **19520** (S+) | 8.7s | 75/s | 63/3904 | Swarm Clear |
| 5 | 6× → SAW → KIL→ → PRC → FLK | **379** (S) | **18301** (S+) | 7.2s | 25/s | 76/3660 | Swarm Clear |
| 6 | 6× → SAW → KIL→ → 6× → FLK | **332** (A) | **18207** (S+) | 8.3s | 79/s | 66/3641 | Swarm Clear |
| 7 | 6× → PRC → FLK → KIL→ → FLK | **205** (B) | **18201** (S+) | 13.4s | 42/s | 41/3640 | Swarm Clear |
| 8 | 6× → PRC → RIC → 3× → FLK | **1173** (S+) | **18148** (S+) | 2.3s | 49/s | 235/3630 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 7 · 840 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 3× → SAW → T45→ → 6× → 3× → HOM → SAW | **57565** (S+) | **133292** (S+) | 0s | 458/s | 7196/16662 | Balanced |
| 2 | 6× → 3× → SAW → T45→ → 6× → 6× → HOM → SAW | **50527** (S+) | **117235** (S+) | 0.1s | 440/s | 6316/14654 | Balanced |
| 3 | 6× → HVY → 3× → SAW → T45→ → 6× → 3× → SAW | **45587** (S+) | **188989** (S+) | 0.1s | 454/s | 5698/23624 | Swarm Clear |
| 4 | 6× → 3× → SAW → T45→ → 6× → 2× → HOM → SAW | **43332** (S+) | **101166** (S+) | 0.1s | 325/s | 5417/12646 | Balanced |
| 5 | 6× → 3× → SAW → T45→ → 6× → 3× → HOM → FLR | **42661** (S+) | **79735** (S+) | 0.1s | 497/s | 5333/9967 | Boss / Single |
| 6 | 6× → HVY → 3× → SAW → T45→ → 6× → HOM → SAW | **42365** (S+) | **101125** (S+) | 0.1s | 175/s | 5296/12641 | Balanced |
| 7 | 6× → 3× → SAW → T45→ → 6× → 3× → HOM → FLK | **40523** (S+) | **131909** (S+) | 0.1s | 477/s | 5065/16489 | Swarm Clear |
| 8 | 6× → HVY → 3× → SAW → T45→ → 6× → 6× → SAW | **40147** (S+) | **166438** (S+) | 0.1s | 435/s | 5018/20805 | Swarm Clear |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → PRC → ARC → KIL→ → 6× → PRC → 3× → FLK | **316** (B) | **1888743** (S+) | 8.7s | 716/s | 40/236093 | Swarm Clear |
| 2 | 6× → PRC → SAW → KIL→ → 6× → PRC → 3× → FLK | **745** (A) | **1884086** (S+) | 3.7s | 713/s | 93/235511 | Swarm Clear |
| 3 | 6× → 3× → SAW → KIL→ → 6× → PRC → 3× → FLK | **1635** (S+) | **1740809** (S+) | 1.7s | 867/s | 204/217601 | Swarm Clear |
| 4 | 6× → PRC → 3× → FLK → KIL→ → 6× → PRC → FLK | **938** (A) | **1674045** (S+) | 2.9s | 645/s | 117/209256 | Swarm Clear |
| 5 | 6× → PRC → FLK → KIL→ → 6× → PRC → 3× → FLK | **377** (B) | **1656858** (S+) | 7.3s | 626/s | 47/207107 | Swarm Clear |
| 6 | 6× → PRC → SAW → KIL→ → 6× → 6× → PRC → FLK | **712** (A) | **1652862** (S+) | 3.9s | 682/s | 89/206608 | Swarm Clear |
| 7 | 6× → PRC → ARC → KIL→ → 6× → 6× → PRC → FLK | **299** (C) | **1639976** (S+) | 9.2s | 678/s | 37/204997 | Swarm Clear |
| 8 | 6× → 3× → SAW → KIL→ → 6× → 6× → PRC → FLK | **1567** (S) | **1527142** (S+) | 1.8s | 831/s | 196/190893 | Swarm Clear |

## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)

| Module | Kind | Top-60 ST | Top-60 Swarm | Status |
| --- | --- | --- | --- | --- |
| Rivet Bolt (`RVT`) | projectile | 7/60 | 0/60 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 5/60 | 46/60 | Swarm Specialist |
| Incendiary Flare (`FLR`) | projectile | 12/60 | 0/60 | Boss Specialist |
| Arc Spark (`ARC`) | projectile | 4/60 | 7/60 | Swarm Specialist |
| Sawtooth Disc (`SAW`) | projectile | 41/60 | 29/60 | Healthy |
| Napalm Canister (`NAP`) | projectile | 0/60 | 0/60 | Unused (Buff/Rework) |
| Heavy Brass (`HVY`) | modifier | 25/60 | 8/60 | Boss Specialist |
| Whisker-Seeker (`HOM`) | modifier | 30/60 | 1/60 | Boss Specialist |
| Piercing Nose (`PRC`) | modifier | 1/60 | 43/60 | Swarm Specialist |
| Ricochet Rim (`RIC`) | modifier | 2/60 | 4/60 | Swarm Specialist |
| Rapid Breech (`RPD`) | modifier | 12/60 | 3/60 | Boss Specialist |
| Twin Barrel (`2×`) | multicast | 7/60 | 9/60 | Healthy |
| Tri-Fan (`3×`) | multicast | 41/60 | 27/60 | Boss Specialist |
| Brass Nova (`6×`) | multicast | 43/60 | 52/60 | Dominant Staple |
| On-Hit Detonator (`HIT→`) | trigger | 0/60 | 0/60 | Unused (Buff/Rework) |
| On-Kill Chain (`KIL→`) | trigger | 0/60 | 30/60 | Swarm Specialist |
| 0.45s Fuse Timer (`T45→`) | trigger | 23/60 | 0/60 | Boss Specialist |

## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)

> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Wave 3 Swarm salvos (33 dmg / 390 acc) and Wave 5 Boss Lv 7 Heavy salvos (86 dmg / 810 acc).

| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zero-Start Baseline (0 Cubes · 0 Relics) | 100+0 | 0% / 0% | **100** (D) | **100** (D) | **100** (D) | 99 | 0/0 Syn · 0 Plain | Baseline |
| Unactivated 9-Cube Synergy Grid (Ace iLvl 3 · 0/9 Active) | 220+128 | 57% / 49% | **2085** (A) | **812** (B) | **1301** (B) | 371 | 0/9 Syn · 0 Plain | Swarm Tank |
| High-Output Plain Grid (9 Ace Plain iLvl 3 · 0 Relics) | 175+160 | 71% / 55% | **3838** (S) | **1050** (B) | **2007** (A) | 376 | 0/0 Syn · 9 Plain | Swarm Tank |
| Activated Hybrid Synergy Grid (9 Ace iLvl 3 · 9/9 Active) | 301+282 | 68% / 48% | **5317** (S) | **1755** (A) | **3055** (S) | 620 | 9/9 Syn · 0 Plain | Swarm Tank |
| Synergy Master Tri-Core (9 Ace iLvl 3 · TriCore + Aegis + Baffle) | 329+394 | 76% / 57% | **10686** (S+) | **4007** (S+) | **6544** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |
| Pure Armor Ironclad (9 Ace ARM iLvl 3 · Bulwark + Baffle + Scarf) | 145+0 | 89% / 0% | **3097** (A) | **1001** (B) | **1761** (A) | 301 | 9/9 Syn · 0 Plain | Swarm Tank |
| Evasion Ghostwing (6 EVA / 3 SHD Ace iLvl 3 · Ghostwing + Dynamo + Scarf) | 100+170 | 0% / 82% | **3193** (A) | **1651** (A) | **2296** (A) | 269 | 9/9 Syn · 0 Plain | Swarm Tank |
| Pure Shield Dynamo (9 Ace SHD iLvl 3 · Dynamo + Aegis + Siphon) | 100+1035 | 0% / 0% | **2961** (A) | **2881** (S) | **2921** (S) | 1200 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Hull Dreadnought (6 HUL / 3 ARM Ace iLvl 3 · Rivets + Baffle + Scarf) | 952+0 | 78% / 0% | **4851** (S) | **2311** (S) | **3348** (S) | 1283 | 9/9 Syn · 0 Plain | Swarm Tank |
| Endgame Legendary Synergy (9 Mythic iLvl 7 · TriCore + Aegis + Baffle) | 584+782 | 85% / 73% | **53573** (S+) | **14812** (S+) | **28170** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |

## 9. Item Level vs. Rarity Power Ladder (iLvl 1–10)

> Scaling rule: **+20% compounding per iLvl** vs. **~14% per Rarity step** (Standard 1.00× / Brass-Forged 1.14× / Ace-Grade 1.30× / Legendary 1.48×). Every `iLvl (L+1)` item of rarity `R` strictly beats both `iLvl L` of rarity `R` (+20%) and `iLvl L` of rarity `R+1` (+5.2%–5.4%). Relics remain timeless (excluded from iLvl).

| Item Level | Standard (1.00×) | Brass-Forged (1.14×) | Ace-Grade (1.30×) | Legendary (1.48×) |
| --- | --- | --- | --- | --- |
| iLvl 1 | **1.00×** (16 dmg · 68 ARM) | **1.14×** (18 dmg · 77 ARM) | **1.30×** (21 dmg · 88 ARM) | **1.48×** (24 dmg · 100 ARM) |
| iLvl 2 | **1.20×** (19 dmg · 81 ARM) | **1.37×** (22 dmg · 92 ARM) | **1.56×** (25 dmg · 105 ARM) | **1.78×** (28 dmg · 120 ARM) |
| iLvl 3 | **1.44×** (23 dmg · 97 ARM) | **1.64×** (26 dmg · 111 ARM) | **1.87×** (30 dmg · 126 ARM) | **2.13×** (34 dmg · 144 ARM) |
| iLvl 4 | **1.73×** (28 dmg · 117 ARM) | **1.97×** (32 dmg · 133 ARM) | **2.25×** (36 dmg · 152 ARM) | **2.56×** (41 dmg · 173 ARM) |
| iLvl 5 | **2.07×** (33 dmg · 140 ARM) | **2.36×** (38 dmg · 160 ARM) | **2.70×** (43 dmg · 182 ARM) | **3.07×** (49 dmg · 207 ARM) |
| iLvl 6 | **2.49×** (40 dmg · 168 ARM) | **2.84×** (45 dmg · 191 ARM) | **3.23×** (52 dmg · 218 ARM) | **3.68×** (59 dmg · 249 ARM) |
| iLvl 7 | **2.99×** (48 dmg · 202 ARM) | **3.40×** (54 dmg · 230 ARM) | **3.88×** (62 dmg · 262 ARM) | **4.42×** (71 dmg · 298 ARM) |
| iLvl 8 | **3.58×** (57 dmg · 242 ARM) | **4.08×** (65 dmg · 276 ARM) | **4.66×** (75 dmg · 314 ARM) | **5.30×** (85 dmg · 358 ARM) |
| iLvl 9 | **4.30×** (69 dmg · 290 ARM) | **4.90×** (78 dmg · 331 ARM) | **5.59×** (89 dmg · 377 ARM) | **6.36×** (102 dmg · 430 ARM) |
| iLvl 10 | **5.16×** (83 dmg · 348 ARM) | **5.88×** (94 dmg · 397 ARM) | **6.71×** (107 dmg · 453 ARM) | **7.64×** (122 dmg · 515 ARM) |

## 10. Simulated 5-Wave Tight Loot Economy (10,000 Sorties)

> Modeled across Waves 1–4 (29 regular mobs + 3 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **3.60** (plus **8.27%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (29 kills) | 5.24% | 1.52 | 78% | 20.1% | 1.9% | 0% | Wave N |
| Elite Ace (3 kills) | 24.6% | 0.74 | 27.5% | 54.4% | 16.2% | 2% | Wave N + 1 |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 26.1% | 62% | 11.8% | Wave N + 2 |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.34 | 15.6% | 54.6% | 26.2% | 3.6% | Wave N + 2 |
| Boss Timeless Relic Roll | 8.27% | 0.08 | — | — | — | 100.0% | Timeless |

## 11. Level-Scaled Enemy, Boss & Multi-Stage Progression Matrix (Lv 1 → Lv 12)

> Wave 10 (*Endless Escalation*) is currently a placeholder benchmark target validating long-term scaling curves before an Endless mode is implemented.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Wave 1 | Tabby Scout (Regular) | **Lv 1** (drops iLvl 1) | 46 HP | 14 dmg / 240 acc | Starter 3s · Std iLvl 1 | **0.5s** (97 DPS) | **100 EHP** (0 cubes) |
| Wave 3 | Calico Bomber (Regular) | **Lv 3** (drops iLvl 3) | 159 HP | 33 dmg / 390 acc | Mid 4s · Brass iLvl 3 | **0.3s** (455 DPS) | **560 EHP** (4 cubes) |
| Wave 4 | Siamese Sniper (Elite) | **Lv 5** (drops iLvl 5) | 322 HP | 74 dmg / 698 acc | Mid 5s · Ace iLvl 4 | **0.7s** (479 DPS) | **1020 EHP** (6 cubes) |
| Wave 5 | Baron von Whiskers (Boss) | **Lv 7** (drops iLvl 7) | 2747 HP | 86 dmg / 810 acc | Pre-Boss 5s · Ace iLvl 5 | **4.3s** (642 DPS) | **3071 EHP** (9 cubes) |
| Wave 10 *(Endless Placeholder)* | Dreadnought Boss (Endless) | **Lv 12** (drops iLvl 12) | 33590 HP | 198 dmg / 1853 acc | Endgame 8s · Leg iLvl 10 | **2.8s** (11999 DPS) | **16922 EHP** (9 cubes) |
