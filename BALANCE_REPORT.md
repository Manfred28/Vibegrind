# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **461ms** · Evaluated **2350** builds directly through the production chain compiler.

## Benchmark Enemy HP Calibration
- **Wave 1 Tabby Scout**: 46 HP
- **Wave 3 Calico Bomber**: 151 HP
- **Swarm Pack Model**: 5 enemies @ 115 avg HP
- **Wave 5 Boss (Baron von Whiskers)**: 1450 HP (**Single-Target** benchmark)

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
| PASS | Activated Cube Synergies beat unactivated grids & High-Output Plain builds reach A/S tier | Unact(0/9)=982 (B) < Plain(9H-O)=1514 (A) < Active(9/9)=2268 (A) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=7.1 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |

## 2. Automated Balance Alerts

- **Alert**: On-Kill underperforms On-Hit in 3-slot Swarm (240 vs 274 DPS) — consider buffing On-Kill payload multiplier.
- **Alert**: 2 Standard 3-slot combo(s) hit S+ Single-Target (>240 DPS / <6s Boss TTK); top: RPD → RPD → FLR (255 DPS).
- **Alert**: 622 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: PRC → 3× → 3× → FLR → KIL→ → 6× → 2× → ARC (1667/s).
- **Alert**: Dominant staple alert: "Brass Nova" appears in 33/60 top ST and 50/60 top Swarm builds.
- **Alert**: Unused module alert: "On-Hit Detonator" appeared in 0 / 120 top Single-Target & Swarm builds.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s · Rivet → On-Hit → Arc | **87** (B) | **107** (C) | 16.7s | 6/s | 29/36 | Boss / Single |
| Early 3s · Twin + Heavy + Flak | **149** (A) | **327** (S) | 9.7s | 6/s | 50/109 | Balanced |
| Early 3s · Flak → On-Kill → Flak | **52** (D) | **212** (A) | 27.9s | 3/s | 17/71 | Swarm Clear |
| Early 3s · Rivet → 0.45s Fuse → Sawtooth | **102** (B) | **173** (B) | 14.2s | 4/s | 34/58 | Balanced |
| Mid 4s · Homing + Tri-Fan + Arc | **309** (A) | **524** (A) | 4.7s | 15/s | 77/131 | Boss / Single |
| Mid 5s · Heavy + Rivet → On-Hit → Twin + Flak | **323** (A) | **600** (A) | 4.5s | 6/s | 65/120 | Balanced |
| Mid 5s · Pierce + Sawtooth → On-Kill → Nova + Flare | **99** (C) | **2941** (S+) | 14.6s | 21/s | 20/588 | Swarm Clear |
| Endgame 8s Boss · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **2486** (S+) | **9636** (S+) | 0.6s | 15/s | 311/1205 | Swarm Clear |
| Endgame 8s Swarm · Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **295** (C) | **51555** (S+) | 4.9s | 140/s | 42/7365 | Swarm Clear |
| Endgame 8s Stress · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **987** (S) | **41578** (S+) | 1.5s | 583/s | 123/5197 | Swarm Clear |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · 780 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | RPD → RPD → FLR | **255** (S+) | **431** (S) | 5.7s | 9/s | 85/144 | Balanced |
| 2 | 6× → 3× → SAW | **253** (S+) | **1018** (S+) | 5.7s | 37/s | 84/339 | Swarm Clear |
| 3 | HVY → 3× → FLR | **224** (S) | **426** (S) | 6.5s | 9/s | 75/142 | Balanced |
| 4 | 3× → 3× → FLR | **222** (S) | **575** (S+) | 6.5s | 23/s | 74/192 | Swarm Clear |
| 5 | 6× → HOM → FLR | **221** (S) | **457** (S) | 6.6s | 16/s | 74/152 | Balanced |
| 6 | HVY → RPD → FLR | **216** (S) | **365** (S) | 6.7s | 5/s | 72/122 | Balanced |
| 7 | RPD → RPD → SAW | **214** (S) | **441** (S) | 6.8s | 7/s | 71/147 | Balanced |
| 8 | HVY → HVY → FLR | **210** (S) | **356** (S) | 6.9s | 3/s | 70/119 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 3× → SAW | **253** (S+) | **1018** (S+) | 5.7s | 37/s | 84/339 | Swarm Clear |
| 2 | 6× → 2× → SAW | **209** (S) | **838** (S+) | 6.9s | 27/s | 70/279 | Swarm Clear |
| 3 | 6× → 6× → SAW | **199** (S) | **801** (S+) | 7.3s | 33/s | 66/267 | Swarm Clear |
| 4 | 6× → PRC → SAW | **128** (A) | **786** (S+) | 11.3s | 14/s | 43/262 | Swarm Clear |
| 5 | 6× → PRC → FLR | **85** (B) | **768** (S+) | 17.1s | 16/s | 28/256 | Swarm Clear |
| 6 | 6× → 3× → FLR | **172** (S) | **737** (S+) | 8.4s | 41/s | 57/246 | Swarm Clear |
| 7 | 6× → HVY → SAW | **182** (S) | **731** (S+) | 8s | 14/s | 61/244 | Swarm Clear |
| 8 | 6× → PRC → FLK | **70** (C) | **731** (S+) | 20.7s | 15/s | 23/244 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | ARC → KIL→ → SAW | **34** (D) | **115** (C) | 42.6s | 3/s | 11/38 | Swarm Clear |
| 2 | ARC → KIL→ → FLK | **36** (D) | **106** (C) | 40.3s | 3/s | 12/35 | Swarm Clear |
| 3 | RVT → KIL→ → SAW | **36** (D) | **79** (D) | 40.3s | 3/s | 12/26 | Balanced |
| 4 | RVT → KIL→ → FLK | **38** (D) | **72** (D) | 38.2s | 3/s | 13/24 | Balanced |
| 5 | ARC → KIL→ → FLR | **39** (D) | **115** (C) | 37.2s | 3/s | 13/38 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · 860 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → HVY → 3× → HOM → FLR | **2210** (S+) | **4106** (S+) | 0.7s | 55/s | 442/821 | Balanced |
| 2 | 6× → HVY → 3× → HOM → SAW | **2111** (S+) | **5148** (S+) | 0.7s | 49/s | 422/1030 | Balanced |
| 3 | 6× → 6× → HVY → HOM → FLR | **1872** (S+) | **3479** (S+) | 0.8s | 50/s | 374/696 | Balanced |
| 4 | 6× → 6× → HVY → HOM → SAW | **1774** (S+) | **4325** (S+) | 0.8s | 46/s | 355/865 | Balanced |
| 5 | 6× → HVY → 3× → HOM → FLK | **1770** (S+) | **3817** (S+) | 0.8s | 51/s | 354/763 | Balanced |
| 6 | 6× → HVY → HVY → 3× → SAW | **1749** (S+) | **7026** (S+) | 0.8s | 48/s | 350/1405 | Swarm Clear |
| 7 | 6× → RPD → 3× → HOM → FLR | **1721** (S+) | **3198** (S+) | 0.8s | 70/s | 344/640 | Balanced |
| 8 | 6× → HVY → 2× → HOM → FLR | **1704** (S+) | **3167** (S+) | 0.9s | 39/s | 341/633 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → HVY → PRC → 3× → FLR | **736** (S+) | **8614** (S+) | 2s | 55/s | 147/1723 | Swarm Clear |
| 2 | 6× → PRC → PRC → 3× → FLR | **451** (S) | **8568** (S+) | 3.2s | 56/s | 90/1714 | Swarm Clear |
| 3 | 6× → PRC → PRC → 3× → FLK | **360** (S) | **7933** (S+) | 4s | 52/s | 72/1587 | Swarm Clear |
| 4 | 6× → HVY → PRC → 3× → FLK | **583** (S+) | **7917** (S+) | 2.5s | 51/s | 117/1583 | Swarm Clear |
| 5 | 6× → HVY → PRC → 3× → SAW | **1060** (S+) | **7607** (S+) | 1.4s | 49/s | 212/1521 | Swarm Clear |
| 6 | 6× → PRC → RIC → 3× → FLR | **841** (S+) | **7430** (S+) | 1.7s | 57/s | 168/1486 | Swarm Clear |
| 7 | 6× → 6× → PRC → PRC → FLR | **387** (S) | **7342** (S+) | 3.7s | 52/s | 77/1468 | Swarm Clear |
| 8 | 6× → 6× → HVY → PRC → FLR | **620** (S+) | **7255** (S+) | 2.3s | 50/s | 124/1451 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · 700 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 3× → 3× → ARC → T45→ → HVY → 3× → 3× → SAW | **34119** (S+) | **116448** (S+) | 0s | 600/s | 4265/14556 | Swarm Clear |
| 2 | 3× → 3× → ARC → T45→ → HVY → 3× → 3× → FLR | **34118** (S+) | **92677** (S+) | 0s | 652/s | 4265/11585 | Balanced |
| 3 | 3× → 3× → RVT → T45→ → HVY → 3× → 3× → SAW | **32668** (S+) | **110938** (S+) | 0s | 574/s | 4084/13867 | Swarm Clear |
| 4 | 6× → 2× → FLR → T45→ → HVY → 3× → 3× → SAW | **32584** (S+) | **112310** (S+) | 0s | 580/s | 4073/14039 | Swarm Clear |
| 5 | 3× → 3× → ARC → T45→ → 6× → 2× → HOM → SAW | **32496** (S+) | **79204** (S+) | 0s | 677/s | 4062/9901 | Balanced |
| 6 | 3× → 3× → RVT → T45→ → HVY → 3× → 3× → FLR | **32474** (S+) | **87654** (S+) | 0s | 620/s | 4059/10957 | Balanced |
| 7 | 3× → 3× → ARC → T45→ → 6× → 2× → HOM → FLR | **32308** (S+) | **61460** (S+) | 0s | 734/s | 4039/7683 | Boss / Single |
| 8 | 6× → 2× → FLR → T45→ → HVY → 3× → 3× → FLR | **32159** (S+) | **88524** (S+) | 0s | 622/s | 4020/11066 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → HVY → SAW → KIL→ → PRC → 3× → 3× → FLR | **650** (A) | **416691** (S+) | 2.2s | 377/s | 81/52086 | Swarm Clear |
| 2 | 6× → HVY → SAW → KIL→ → PRC → 3× → 3× → FLK | **625** (A) | **405441** (S+) | 2.3s | 362/s | 78/50680 | Swarm Clear |
| 3 | 6× → HVY → SAW → KIL→ → 6× → PRC → 2× → FLR | **646** (A) | **378213** (S+) | 2.2s | 420/s | 81/47277 | Swarm Clear |
| 4 | HVY → 3× → 3× → SAW → KIL→ → 3× → 3× → SAW | **1695** (S+) | **370409** (S+) | 0.9s | 838/s | 212/46301 | Swarm Clear |
| 5 | HVY → 3× → 3× → SAW → KIL→ → 6× → 2× → SAW | **1683** (S+) | **366443** (S+) | 0.9s | 932/s | 210/45805 | Swarm Clear |
| 6 | 6× → HVY → SAW → KIL→ → 6× → PRC → 2× → FLK | **621** (A) | **366364** (S+) | 2.3s | 403/s | 78/45796 | Swarm Clear |
| 7 | 6× → HVY → 2× → SAW → KIL→ → 3× → 3× → SAW | **1437** (S) | **362762** (S+) | 1s | 835/s | 180/45345 | Swarm Clear |
| 8 | HVY → 3× → 3× → SAW → KIL→ → 6× → PRC → FLR | **1792** (S+) | **358333** (S+) | 0.8s | 405/s | 224/44792 | Swarm Clear |

## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)

| Module | Kind | Top-60 ST | Top-60 Swarm | Status |
| --- | --- | --- | --- | --- |
| Rivet Bolt (`RVT`) | projectile | 7/60 | 0/60 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 3/60 | 15/60 | Swarm Specialist |
| Incendiary Flare (`FLR`) | projectile | 34/60 | 23/60 | Healthy |
| Arc Spark (`ARC`) | projectile | 8/60 | 0/60 | Boss Specialist |
| Sawtooth Disc (`SAW`) | projectile | 28/60 | 34/60 | Healthy |
| Heavy Brass (`HVY`) | modifier | 28/60 | 29/60 | Healthy |
| Whisker-Seeker (`HOM`) | modifier | 25/60 | 3/60 | Boss Specialist |
| Piercing Nose (`PRC`) | modifier | 0/60 | 39/60 | Swarm Specialist |
| Ricochet Rim (`RIC`) | modifier | 2/60 | 3/60 | Healthy |
| Rapid Breech (`RPD`) | modifier | 10/60 | 2/60 | Boss Specialist |
| Twin Barrel (`2×`) | multicast | 16/60 | 17/60 | Healthy |
| Tri-Fan (`3×`) | multicast | 41/60 | 36/60 | Healthy |
| Brass Nova (`6×`) | multicast | 33/60 | 50/60 | Dominant Staple |
| On-Hit Detonator (`HIT→`) | trigger | 0/60 | 0/60 | Unused (Buff/Rework) |
| On-Kill Chain (`KIL→`) | trigger | 0/60 | 20/60 | Swarm Specialist |
| 0.45s Fuse Timer (`T45→`) | trigger | 25/60 | 0/60 | Boss Specialist |

## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)

> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Wave 3 Swarm pellets (18 dmg / 128 acc) and Wave 3 Heavy/Boss salvos (59 dmg / 203 acc).

| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zero-Start Baseline (0 Cubes · 0 Relics) | 100+0 | 0% / 0% | **100** (D) | **100** (D) | **100** (D) | 99 | 0/0 Syn · 0 Plain | Baseline |
| Unactivated 9-Cube Synergy Grid (Ace · 0/9 Active) | 188+94 | 51% / 46% | **1313** (B) | **735** (B) | **982** (B) | 299 | 0/9 Syn · 0 Plain | Swarm Tank |
| High-Output Plain Grid (9 Ace Plain · 0 Relics) | 156+118 | 66% / 52% | **2271** (A) | **1009** (B) | **1514** (A) | 305 | 0/0 Syn · 9 Plain | Swarm Tank |
| Activated Hybrid Synergy Grid (9 Ace · 9/9 Active · 0 Relics) | 255+212 | 62% / 45% | **3192** (A) | **1612** (A) | **2268** (A) | 495 | 9/9 Syn · 0 Plain | Swarm Tank |
| Synergy Master Tri-Core (9 Ace · TriCore + Aegis + Baffle) | 279+317 | 73% / 56% | **8130** (S+) | **4383** (S+) | **5969** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |
| Pure Armor Ironclad (9 Ace ARM · Bulwark + Baffle + Scarf) | 145+0 | 87% / 0% | **2934** (A) | **1603** (A) | **2169** (A) | 280 | 9/9 Syn · 0 Plain | Swarm Tank |
| Evasion Ghostwing (6 EVA / 3 SHD Ace · Ghostwing + Dynamo + Scarf) | 100+125 | 0% / 80% | **2279** (A) | **1702** (A) | **1969** (A) | 224 | 9/9 Syn · 0 Plain | Balanced Defense |
| Pure Shield Dynamo (9 Ace SHD · Dynamo + Aegis + Siphon) | 100+760 | 0% / 0% | **2212** (A) | **2152** (S) | **2182** (A) | 1200 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Hull Dreadnought (6 HUL / 3 ARM Ace · Rivets + Baffle + Scarf) | 746+0 | 73% / 0% | **2935** (A) | **1924** (A) | **2376** (A) | 1002 | 9/9 Syn · 0 Plain | Balanced Defense |
| Endgame Legendary Synergy (9 Mythic · TriCore + Aegis + Baffle) | 304+353 | 75% / 59% | **9582** (S+) | **5322** (S+) | **7141** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |
