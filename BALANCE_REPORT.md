# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **583ms** · Evaluated **2245** builds + **10,000** 5-wave loot sorties directly through the production compilers.

## Benchmark Enemy Level & HP Calibration
- **Wave 1 Tabby Scout (Lv 1)**: 46 HP
- **Wave 3 Calico Bomber (Lv 3)**: 159 HP
- **Swarm Pack Model (Lv 3)**: 5 enemies @ 120 avg HP
- **Wave 5 Boss — Baron von Whiskers (Lv 7)**: 2747 HP (**Single-Target** benchmark)
- **Wave 10 Boss — Endless Dreadnought Placeholder (Lv 12)**: 33590 HP

## 1. Automated Regression Invariants

| Status | Invariant | Details |
| --- | --- | --- |
| PASS | Parent -90% penalty inherits across Depth 0 → 1 → 2 | D0=0.1x (2 dmg), D1=0.075x (2 dmg), D2=0.165x (5 dmg) |
| PASS | Parent multicast penalty (Twin 0.85×) inherits into On-Hit child | D0=0.85x (14 dmg), D1=0.6375x (15 dmg, expected 15) |
| PASS | Weapon chassis baseStats.damageMult (1.24×) does not double-compound | D0=20, D1=20, D2=20 (expected 20 at all 3 depths) |
| PASS | Trailing modifiers/triggers never wrap and add 0 cooldown overhead | Clean=16 dmg @ 0.14s vs Trailing=16 dmg @ 0.14s (unused: 1,2,3) |
| PASS | 1,000-sample weapon drop fuzzer: zero unusable trailing locks & <= 3 locks | 1,000 / 1,000 dropped weapons valid |
| PASS | Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers) | Blocks=1, P1=1x (16 dmg), P2=2x (15 dmg), Matches [P1+Trig+Multi+P2]=true |
| PASS | Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast | Blocks=1, Primary=2x Flak Canister, UnusedSlots=1 |
| PASS | Defense hard caps strictly < 100% & Boss-only Relic drop <= 10% | MaxArm=90% (cap 90%), MaxEva=85% (cap 85%), BossRelic=8% |
| PASS | PoE Evasion Entropy converges cleanly with zero unlucky hit streaks | Target=75.0% -> Observed=75.00%, MaxConsecutiveHits=1 |
| PASS | Activated Cube Synergies beat unactivated grids & High-Output Plain builds reach A/S tier | Unact(0/9)=1427 (A) < Plain(9H-O)=2293 (A) < Active(9/9)=3402 (S) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=7.1 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |
| PASS | Item Level vs Rarity monotonicity: iLvl(L+1, R) > iLvl(L, R+1) > iLvl(L, R) across all 26 item archetypes | 630/630 deterministic comparisons strictly monotonic (iLvl 1–8) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 9/9 Relics verified level-agnostic & Legendary |
| PASS | Enemy Level ↔ Item Level coupling: Regular=W, Elite=W+1, Boss=W+2 inherited by all gear drops | Waves 1–10 verified · 90/90 rolled Weapons/Modules/Cubes matched enemy level |
| PASS | 10,000-sortie Tight Loot Economy: ~5% mobs (0% Leg), ~25% elites, 1–2 boss drops (high Ace+) | Mob=5.24% (0 Leg), Elite=25.1%, Boss=1.36 (73.7% Ace+, 7.92% Relic), Total/5W=3.63 |
| PASS | Multi-level Offense & Defense scaling sanity (Lv 1 Starter -> Lv 7 Baron -> Lv 12 Endless) | Lv1 Tabby=0.53s, Lv7 Baron=4.3s (35.7 heavy hits EHP), Lv12 Endless=2.7s (85.5 heavy hits EHP) |

## 2. Automated Balance Alerts

- **Alert**: On-Kill underperforms On-Hit in 3-slot Swarm (235 vs 274 DPS) — consider buffing On-Kill payload multiplier.
- **Alert**: 2 Standard 3-slot combo(s) hit S+ Single-Target (>240 DPS / <6s Boss TTK); top: RPD → RPD → FLR (255 DPS).
- **Alert**: 279 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: 6× → 3× → SAW → KIL→ → 6× → PRC → 3× → ARC (1003/s).
- **Alert**: Dominant staple alert: "Brass Nova" appears in 45/60 top ST and 53/60 top Swarm builds.
- **Alert**: Unused module alert: "On-Hit Detonator" appeared in 0 / 120 top Single-Target & Swarm builds.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **87** (B) | **107** (C) | 31.6s | 6/s | 29/36 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **149** (A) | **327** (S) | 18.4s | 6/s | 50/109 | Balanced |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **52** (D) | **208** (B) | 52.8s | 3/s | 17/69 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **102** (B) | **173** (B) | 26.9s | 4/s | 34/58 | Balanced |
| Mid 4s (iLvl 3) · Homing + Tri-Fan + Arc | **408** (S) | **698** (A) | 6.7s | 14/s | 102/175 | Boss / Single |
| Mid 5s (iLvl 5) · Heavy + Rivet → On-Hit → Twin + Flak | **642** (S+) | **1188** (S) | 4.3s | 6/s | 128/238 | Balanced |
| Mid 5s (iLvl 5) · Pierce + Sawtooth → On-Kill → Nova + Flare | **213** (A) | **14194** (S+) | 12.9s | 47/s | 43/2839 | Swarm Clear |
| Endgame 8s Boss (iLvl 7) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **4468** (S+) | **16448** (S+) | 0.6s | 10/s | 559/2056 | Swarm Clear |
| Endgame 8s Swarm (iLvl 7) · Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **538** (A) | **119017** (S+) | 5.1s | 105/s | 77/17002 | Swarm Clear |
| Endgame 8s Stress (iLvl 7) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **1731** (S+) | **54325** (S+) | 1.6s | 272/s | 216/6791 | Swarm Clear |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 780 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | RPD → RPD → FLR | **255** (S+) | **431** (S) | 10.8s | 9/s | 85/144 | Balanced |
| 2 | 6× → 3× → SAW | **253** (S+) | **1018** (S+) | 10.9s | 37/s | 84/339 | Swarm Clear |
| 3 | HVY → 3× → FLR | **224** (S) | **426** (S) | 12.3s | 9/s | 75/142 | Balanced |
| 4 | 3× → 3× → FLR | **222** (S) | **575** (S+) | 12.4s | 23/s | 74/192 | Swarm Clear |
| 5 | 6× → HOM → FLR | **221** (S) | **457** (S) | 12.4s | 16/s | 74/152 | Balanced |
| 6 | HVY → RPD → FLR | **216** (S) | **365** (S) | 12.7s | 5/s | 72/122 | Balanced |
| 7 | RPD → RPD → SAW | **214** (S) | **441** (S) | 12.8s | 7/s | 71/147 | Balanced |
| 8 | HVY → HVY → FLR | **210** (S) | **356** (S) | 13.1s | 3/s | 70/119 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 3× → SAW | **253** (S+) | **1018** (S+) | 10.9s | 37/s | 84/339 | Swarm Clear |
| 2 | 6× → 2× → SAW | **209** (S) | **838** (S+) | 13.1s | 27/s | 70/279 | Swarm Clear |
| 3 | 6× → PRC → FLR | **90** (B) | **811** (S+) | 30.5s | 16/s | 30/270 | Swarm Clear |
| 4 | 6× → 6× → SAW | **199** (S) | **801** (S+) | 13.8s | 33/s | 66/267 | Swarm Clear |
| 5 | 6× → PRC → SAW | **128** (A) | **786** (S+) | 21.5s | 14/s | 43/262 | Swarm Clear |
| 6 | 6× → 3× → FLR | **172** (S) | **737** (S+) | 16s | 41/s | 57/246 | Swarm Clear |
| 7 | 6× → HVY → SAW | **182** (S) | **731** (S+) | 15.1s | 14/s | 61/244 | Swarm Clear |
| 8 | 6× → PRC → FLK | **70** (C) | **731** (S+) | 39.2s | 15/s | 23/244 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | ARC → KIL→ → SAW | **34** (D) | **113** (C) | 80.8s | 3/s | 11/38 | Swarm Clear |
| 2 | ARC → KIL→ → FLK | **36** (D) | **104** (C) | 76.3s | 3/s | 12/35 | Swarm Clear |
| 3 | RVT → KIL→ → SAW | **36** (D) | **78** (D) | 76.3s | 3/s | 12/26 | Balanced |
| 4 | RVT → KIL→ → FLK | **38** (D) | **71** (D) | 72.3s | 3/s | 13/24 | Balanced |
| 5 | ARC → KIL→ → FLR | **39** (D) | **113** (C) | 70.4s | 3/s | 13/38 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 5 · 755 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → HVY → 3× → HOM → FLR | **3850** (S+) | **7086** (S+) | 0.7s | 49/s | 770/1417 | Balanced |
| 2 | 6× → HVY → 3× → HOM → SAW | **3751** (S+) | **9147** (S+) | 0.7s | 44/s | 750/1829 | Balanced |
| 3 | 6× → 6× → HVY → HOM → FLR | **3174** (S+) | **5843** (S+) | 0.9s | 45/s | 635/1169 | Balanced |
| 4 | 6× → 3× → SAW → T45→ → FLR | **3166** (S+) | **7487** (S+) | 0.9s | 66/s | 633/1497 | Balanced |
| 5 | 6× → 3× → SAW → T45→ → SAW | **3145** (S+) | **8089** (S+) | 0.9s | 62/s | 629/1618 | Balanced |
| 6 | 6× → HVY → 3× → HOM → FLK | **3116** (S+) | **6668** (S+) | 0.9s | 46/s | 623/1334 | Balanced |
| 7 | 6× → 6× → HVY → HOM → SAW | **3107** (S+) | **7577** (S+) | 0.9s | 41/s | 621/1515 | Balanced |
| 8 | 6× → RPD → 3× → HOM → FLR | **3093** (S+) | **5692** (S+) | 0.9s | 64/s | 619/1138 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → PRC → PRC → 3× → FLR | **915** (S+) | **20004** (S+) | 3s | 50/s | 183/4001 | Swarm Clear |
| 2 | 6× → SAW → KIL→ → 6× → SAW | **326** (A) | **19206** (S+) | 8.4s | 75/s | 65/3841 | Swarm Clear |
| 3 | 6× → HVY → PRC → 3× → FLR | **1368** (S+) | **19147** (S+) | 2s | 49/s | 274/3829 | Swarm Clear |
| 4 | 6× → PRC → PRC → 3× → FLK | **747** (S+) | **18992** (S+) | 3.7s | 47/s | 149/3798 | Swarm Clear |
| 5 | 6× → HVY → PRC → 3× → FLK | **1108** (S+) | **18018** (S+) | 2.5s | 46/s | 222/3604 | Swarm Clear |
| 6 | SAW → KIL→ → 6× → PRC → FLR | **200** (B) | **17811** (S+) | 13.7s | 23/s | 40/3562 | Swarm Clear |
| 7 | PRC → SAW → KIL→ → 6× → SAW | **198** (B) | **17543** (S+) | 13.9s | 44/s | 40/3509 | Swarm Clear |
| 8 | SAW → KIL→ → 6× → PRC → FLK | **192** (B) | **17165** (S+) | 14.3s | 22/s | 38/3433 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 7 · 700 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 3× → FLR → T45→ → 6× → 3× → HOM → SAW | **55725** (S+) | **137963** (S+) | 0s | 492/s | 6966/17245 | Balanced |
| 2 | 6× → 3× → FLR → T45→ → 6× → 3× → HOM → FLR | **55034** (S+) | **106040** (S+) | 0s | 519/s | 6879/13255 | Boss / Single |
| 3 | 6× → 3× → SAW → T45→ → 6× → 3× → HOM → SAW | **53544** (S+) | **133116** (S+) | 0.1s | 467/s | 6693/16640 | Balanced |
| 4 | 6× → 3× → SAW → T45→ → 6× → 3× → HOM → FLR | **52854** (S+) | **102787** (S+) | 0.1s | 492/s | 6607/12848 | Boss / Single |
| 5 | 6× → 3× → FLR → T45→ → 6× → 6× → HOM → SAW | **49134** (S+) | **121802** (S+) | 0.1s | 470/s | 6142/15225 | Balanced |
| 6 | 6× → 3× → FLR → T45→ → 6× → 6× → HOM → FLR | **48202** (S+) | **93099** (S+) | 0.1s | 496/s | 6025/11637 | Boss / Single |
| 7 | 6× → 3× → SAW → T45→ → 6× → 6× → HOM → SAW | **47364** (S+) | **117940** (S+) | 0.1s | 448/s | 5921/14743 | Balanced |
| 8 | 6× → HVY → 3× → SAW → T45→ → 6× → 3× → SAW | **47282** (S+) | **189951** (S+) | 0.1s | 463/s | 5910/23744 | Swarm Clear |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → PRC → SAW → KIL→ → 6× → PRC → 3× → FLR | **782** (A) | **1757964** (S+) | 3.5s | 737/s | 98/219746 | Swarm Clear |
| 2 | 6× → PRC → SAW → KIL→ → 6× → PRC → 3× → FLK | **756** (A) | **1684923** (S+) | 3.6s | 713/s | 95/210615 | Swarm Clear |
| 3 | 6× → 3× → SAW → KIL→ → 6× → PRC → 3× → FLR | **1718** (S+) | **1618347** (S+) | 1.6s | 895/s | 215/202293 | Swarm Clear |
| 4 | 6× → PRC → 3× → FLR → KIL→ → 6× → PRC → FLR | **1254** (S) | **1581602** (S+) | 2.2s | 675/s | 157/197700 | Swarm Clear |
| 5 | 6× → PRC → FLR → KIL→ → 6× → PRC → 3× → FLR | **506** (B) | **1565435** (S+) | 5.4s | 656/s | 63/195679 | Swarm Clear |
| 6 | 6× → 3× → SAW → KIL→ → 6× → PRC → 3× → FLK | **1665** (S+) | **1557728** (S+) | 1.6s | 867/s | 208/194716 | Swarm Clear |
| 7 | 6× → PRC → SAW → KIL→ → 6× → 6× → PRC → FLR | **746** (A) | **1538652** (S+) | 3.7s | 704/s | 93/192332 | Swarm Clear |
| 8 | 6× → PRC → 3× → FLK → KIL→ → 6× → PRC → FLR | **1033** (S) | **1526782** (S+) | 2.7s | 652/s | 129/190848 | Swarm Clear |

## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)

| Module | Kind | Top-60 ST | Top-60 Swarm | Status |
| --- | --- | --- | --- | --- |
| Rivet Bolt (`RVT`) | projectile | 1/60 | 0/60 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 7/60 | 20/60 | Swarm Specialist |
| Incendiary Flare (`FLR`) | projectile | 31/60 | 29/60 | Healthy |
| Arc Spark (`ARC`) | projectile | 1/60 | 0/60 | Boss Specialist |
| Sawtooth Disc (`SAW`) | projectile | 36/60 | 36/60 | Healthy |
| Heavy Brass (`HVY`) | modifier | 24/60 | 5/60 | Boss Specialist |
| Whisker-Seeker (`HOM`) | modifier | 29/60 | 1/60 | Boss Specialist |
| Piercing Nose (`PRC`) | modifier | 0/60 | 44/60 | Swarm Specialist |
| Ricochet Rim (`RIC`) | modifier | 2/60 | 2/60 | Healthy |
| Rapid Breech (`RPD`) | modifier | 10/60 | 1/60 | Boss Specialist |
| Twin Barrel (`2×`) | multicast | 5/60 | 5/60 | Healthy |
| Tri-Fan (`3×`) | multicast | 39/60 | 30/60 | Healthy |
| Brass Nova (`6×`) | multicast | 45/60 | 53/60 | Dominant Staple |
| On-Hit Detonator (`HIT→`) | trigger | 0/60 | 0/60 | Unused (Buff/Rework) |
| On-Kill Chain (`KIL→`) | trigger | 0/60 | 32/60 | Swarm Specialist |
| 0.45s Fuse Timer (`T45→`) | trigger | 26/60 | 0/60 | Boss Specialist |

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

> Modeled across Waves 1–4 (29 regular mobs + 3 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **3.63** (plus **7.92%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (29 kills) | 5.24% | 1.52 | 78.1% | 19.8% | 2% | 0% | Wave N |
| Elite Ace (3 kills) | 25.1% | 0.75 | 28.6% | 53% | 16.2% | 2.2% | Wave N + 1 |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 26.3% | 61.7% | 12% | Wave N + 2 |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.36 | 14.3% | 54.9% | 26.5% | 4.3% | Wave N + 2 |
| Boss Timeless Relic Roll | 7.92% | 0.08 | — | — | — | 100.0% | Timeless |

## 11. Level-Scaled Enemy, Boss & Multi-Stage Progression Matrix (Lv 1 → Lv 12)

> Wave 10 (*Endless Escalation*) is currently a placeholder benchmark target validating long-term scaling curves before an Endless mode is implemented.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Wave 1 | Tabby Scout (Regular) | **Lv 1** (drops iLvl 1) | 46 HP | 14 dmg / 240 acc | Starter 3s · Std iLvl 1 | **0.5s** (87 DPS) | **100 EHP** (0 cubes) |
| Wave 3 | Calico Bomber (Regular) | **Lv 3** (drops iLvl 3) | 159 HP | 33 dmg / 390 acc | Mid 4s · Brass iLvl 3 | **0.4s** (408 DPS) | **560 EHP** (4 cubes) |
| Wave 4 | Siamese Sniper (Elite) | **Lv 5** (drops iLvl 5) | 322 HP | 74 dmg / 698 acc | Mid 5s · Ace iLvl 4 | **0.7s** (477 DPS) | **1020 EHP** (6 cubes) |
| Wave 5 | Baron von Whiskers (Boss) | **Lv 7** (drops iLvl 7) | 2747 HP | 86 dmg / 810 acc | Pre-Boss 5s · Ace iLvl 5 | **4.3s** (642 DPS) | **3071 EHP** (9 cubes) |
| Wave 10 *(Endless Placeholder)* | Dreadnought Boss (Endless) | **Lv 12** (drops iLvl 12) | 33590 HP | 198 dmg / 1853 acc | Endgame 8s · Leg iLvl 10 | **2.7s** (12367 DPS) | **16922 EHP** (9 cubes) |
