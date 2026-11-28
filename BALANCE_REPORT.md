# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **720ms** · Evaluated **2862** builds + **10,000** 5-wave loot sorties directly through the production compilers.

## Benchmark Enemy Level & HP Calibration
- **Campaign Tabby Scout (W1–5 · Lv 1)**: 52 HP
- **Campaign Calico Bomber (W2–4 · Lv 1)**: 120 HP
- **Swarm Pack Model (Lv 1)**: 5 enemies @ 83 avg HP
- **Wave 5 Boss — Baron von Whiskers (Lv 1)**: 2400 HP (**Single-Target** benchmark)
- **Wave 10 Boss — Endless Dreadnought Mk.2 (Lv 2)**: 4920 HP
- **Wave 25 Boss — Endless Dreadnought Mk.5 (Lv 5)**: 42386 HP

## 1. Automated Regression Invariants

| Status | Invariant | Details |
| --- | --- | --- |
| PASS | Parent -90% penalty inherits across Depth 0 → 1 → 2 | D0=0.1x (2 dmg), D1=0.075x (2 dmg), D2=0.165x (4 dmg) |
| PASS | Parent multicast penalty (Twin 0.85×) inherits into On-Hit child | D0=0.85x (14 dmg), D1=0.6375x (14 dmg, expected 14) |
| PASS | Weapon chassis baseStats.damageMult (1.24×) does not double-compound | D0=20, D1=20, D2=20 (expected 20 at all 3 depths) |
| PASS | Trailing modifiers/triggers never wrap and add 0 cooldown overhead | Clean=16 dmg @ 0.19s vs Trailing=16 dmg @ 0.19s (unused: 1,2,3) |
| PASS | 1,000-sample weapon fuzzer: contiguous leading locks (0..k), never penultimate/last, +1 iLvl bonus | 1,000 / 1,000 dropped weapons valid |
| PASS | Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers) | Blocks=1, P1=1x (16 dmg), P2=2x (14 dmg), Matches [P1+Trig+Multi+P2]=true |
| PASS | Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast | Blocks=1, Primary=2x Flak Canister, UnusedSlots=1 |
| PASS | Defense hard caps strictly < 100% & Boss-only Relic drop <= 10% | MaxArm=90% (cap 90%), MaxEva=85% (cap 85%), BossRelic=8% |
| PASS | PoE Evasion Entropy converges cleanly with zero unlucky hit streaks | Target=75.0% -> Observed=75.00%, MaxConsecutiveHits=1 |
| PASS | Activated Cube Synergies beat unactivated grids & High-Output Plain builds reach A/S tier | Unact(0/9)=1028 (B) < Plain(9H-O)=1507 (A) < Active(9/9)=2187 (A) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=7.1 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |
| PASS | Item Level vs Rarity monotonicity: iLvl(L+1, R) > iLvl(L, R+1) > iLvl(L, R) across all 27 item archetypes | 651/651 deterministic comparisons strictly monotonic (iLvl 1–8) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 9/9 Relics verified level-agnostic & Legendary |
| PASS | Boss-Tier Level ↔ iLvl coupling: W1–5=Lv 1, Endless W6–10=Lv 2, +1 every bossfight | Waves 1–25 verified (W1–5=Lv1, W6–10=Lv2, W21–25=Lv5) · 135/135 drops matched tier iLvl |
| PASS | 10,000-sortie Tight Loot Economy: ~5% mobs (0% Leg), ~25% elites, 1–2 boss drops (high Ace+) | Mob=5.28% (0 Leg), Elite=24.7%, Boss=1.35 (73.7% Ace+, 7.72% Relic), Total/5W=3.62 |
| PASS | Harsh Level Scaling: Starter kit struggles vs Lv 5 & unmitigated Lv 5 is lethal, while mitigated Lv 5 holds | Lv1 Tabby=0.42s, Starter vs Lv5 Tabby=7.4s, Naked Lv5=0.51 heavy / 1.75 pellet hits, Lv2 Boss=13.8s, Lv5 Boss=16.3s (Mitigated=18.8 heavy hits) |
| PASS | All 6 Projectile Archetypes carry distinct signature mechanics & Napalm radius cap <= 115px | RVT(Crit 22%), FLK(Airburst 68px+4shrap), FLR(Ignite 55%/s), ARC(Chain×2), SAW(Bounce+20%), NAP(Zone 92px · 0.32× -> iLvl12 103px) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=105/SW=285 (Swarm Clear), Nova+HVY+NAP ST=78/SW=338 vs 2×HVY+RVT ST=134 & 2×HVY+SAW ST=131 |
| PASS | Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag | Solo NAP=0.999s (1.00/s), Rapid+NAP=0.741s, Multi[ARC/NAP]=0.15s/0.969s (Fast=0.794s, Slow=1.126s), Trig[RVT→ARC vs RVT→NAP]=0.22s vs 0.643s |

## 2. Automated Balance Alerts

- **Alert**: 338 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: 6× → PRC → ARC → KIL→ → 6× → PRC → 3× → ARC (1188/s).
- **Alert**: Dominant staple alert: "6-Way Nova" appears in 45/60 top ST and 54/60 top Swarm builds.
- **Alert**: Unused module alert: "On Hit" appeared in 0 / 120 top Single-Target & Swarm builds.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **124** (A) | **166** (B) | 19.4s | 8/s | 41/55 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **109** (B) | **359** (S) | 22s | 5/s | 36/120 | Swarm Clear |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **55** (C) | **497** (S+) | 43.6s | 4/s | 18/166 | Swarm Clear |
| Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial) | **122** (A) | **323** (S) | 19.7s | 2/s | 41/108 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **148** (A) | **250** (A) | 16.2s | 6/s | 49/83 | Balanced |
| Mid 4s (iLvl 3) · Homing + Tri-Fan + Arc | **372** (S) | **754** (A) | 6.5s | 11/s | 93/189 | Balanced |
| Mid 5s (iLvl 5) · Heavy + Rivet → On-Hit → Twin + Flak | **863** (S+) | **2128** (S+) | 2.8s | 8/s | 173/426 | Balanced |
| Mid 5s (iLvl 5) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **482** (S) | **2770** (S+) | 5s | 5/s | 96/554 | Swarm Clear |
| Mid 5s (iLvl 5) · Pierce + Sawtooth → On-Kill → Nova + Flare | **261** (A) | **13958** (S+) | 9.2s | 58/s | 52/2792 | Swarm Clear |
| Endgame 8s Boss (iLvl 7) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **5020** (S+) | **15393** (S+) | 0.5s | 11/s | 628/1924 | Balanced |
| Endgame 8s Swarm (iLvl 7) · Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **656** (A) | **121384** (S+) | 3.7s | 139/s | 94/17341 | Swarm Clear |
| Endgame 8s Stress (iLvl 7) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **3304** (S+) | **47448** (S+) | 0.7s | 244/s | 413/5931 | Swarm Clear |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 1116 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 3× → SAW | **200** (S) | **829** (S+) | 12s | 29/s | 67/276 | Swarm Clear |
| 2 | RPD → RPD → FLR | **196** (S) | **309** (A) | 12.2s | 8/s | 65/103 | Balanced |
| 3 | HVY → RPD → RVT | **182** (S) | **182** (B) | 13.2s | 7/s | 61/61 | Boss / Single |
| 4 | 6× → HOM → SAW | **179** (S) | **465** (S+) | 13.4s | 11/s | 60/155 | Swarm Clear |
| 5 | HVY → RPD → FLR | **170** (S) | **258** (A) | 14.1s | 5/s | 57/86 | Balanced |
| 6 | HVY → RPD → ARC | **169** (S) | **311** (S) | 14.2s | 7/s | 56/104 | Balanced |
| 7 | RVT → T45→ → FLR | **167** (S) | **214** (A) | 14.4s | 8/s | 56/71 | Boss / Single |
| 8 | HVY → HVY → FLR | **166** (S) | **237** (A) | 14.5s | 3/s | 55/79 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → 3× → SAW | **200** (S) | **829** (S+) | 12s | 29/s | 67/276 | Swarm Clear |
| 2 | 6× → 3× → FLK | **106** (B) | **786** (S+) | 22.6s | 32/s | 35/262 | Swarm Clear |
| 3 | 6× → PRC → FLK | **54** (D) | **741** (S+) | 44.4s | 12/s | 18/247 | Swarm Clear |
| 4 | 6× → 2× → SAW | **156** (A) | **645** (S+) | 15.4s | 21/s | 52/215 | Swarm Clear |
| 5 | 6× → PRC → SAW | **101** (B) | **636** (S+) | 23.8s | 11/s | 34/212 | Swarm Clear |
| 6 | 6× → 6× → SAW | **151** (A) | **627** (S+) | 15.9s | 27/s | 50/209 | Swarm Clear |
| 7 | 6× → 2× → FLK | **83** (B) | **616** (S+) | 28.9s | 23/s | 28/205 | Swarm Clear |
| 8 | 6× → 6× → FLK | **80** (B) | **590** (S+) | 30s | 30/s | 27/197 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | ARC → KIL→ → NAP | **25** (D) | **233** (A) | 96s | 2/s | 8/78 | Swarm Clear |
| 2 | FLK → KIL→ → NAP | **28** (D) | **380** (S) | 85.7s | 2/s | 9/127 | Swarm Clear |
| 3 | RVT → KIL→ → NAP | **28** (D) | **141** (B) | 85.7s | 2/s | 9/47 | Swarm Clear |
| 4 | SAW → KIL→ → NAP | **35** (D) | **361** (S) | 68.6s | 2/s | 12/120 | Swarm Clear |
| 5 | FLR → KIL→ → NAP | **41** (D) | **257** (A) | 58.5s | 2/s | 14/86 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 5 · 894 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → HVY → 3× → HOM → SAW | **3340** (S+) | **7565** (S+) | 0.7s | 36/s | 668/1513 | Balanced |
| 2 | 6× → 3× → SAW → T45→ → SAW | **3281** (S+) | **8717** (S+) | 0.7s | 66/s | 656/1743 | Balanced |
| 3 | 6× → ARC → T45→ → 3× → SAW | **3167** (S+) | **8604** (S+) | 0.8s | 66/s | 633/1721 | Balanced |
| 4 | 6× → RPD → 3× → HOM → SAW | **3146** (S+) | **7124** (S+) | 0.8s | 55/s | 629/1425 | Balanced |
| 5 | 6× → ARC → T45→ → 6× → SAW | **3060** (S+) | **12781** (S+) | 0.8s | 110/s | 612/2556 | Swarm Clear |
| 6 | 6× → 3× → SAW → T45→ → FLR | **2980** (S+) | **7279** (S+) | 0.8s | 73/s | 596/1456 | Balanced |
| 7 | 6× → 6× → HVY → HOM → SAW | **2827** (S+) | **6402** (S+) | 0.8s | 34/s | 565/1280 | Balanced |
| 8 | 6× → 6× → SAW → T45→ → SAW | **2795** (S+) | **7422** (S+) | 0.9s | 62/s | 559/1484 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → SAW → KIL→ → 6× → SAW | **374** (S) | **32716** (S+) | 6.4s | 123/s | 75/6543 | Swarm Clear |
| 2 | 6× → SAW → KIL→ → 6× → FLK | **390** (S) | **30232** (S+) | 6.2s | 129/s | 78/6046 | Swarm Clear |
| 3 | SAW → KIL→ → 6× → PRC → FLK | **234** (A) | **28907** (S+) | 10.3s | 32/s | 47/5781 | Swarm Clear |
| 4 | 6× → SAW → KIL→ → PRC → FLK | **425** (S) | **28861** (S+) | 5.6s | 34/s | 85/5772 | Swarm Clear |
| 5 | PRC → ARC → KIL→ → 6× → SAW | **191** (B) | **27071** (S+) | 12.6s | 67/s | 38/5414 | Swarm Clear |
| 6 | PRC → ARC → KIL→ → PRC → FLK | **242** (A) | **26645** (S+) | 9.9s | 18/s | 48/5329 | Swarm Clear |
| 7 | PRC → ARC → KIL→ → 6× → FLK | **206** (B) | **25844** (S+) | 11.7s | 72/s | 41/5169 | Swarm Clear |
| 8 | SAW → KIL→ → 6× → 3× → SAW | **211** (A) | **25008** (S+) | 11.4s | 82/s | 42/5002 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 7 · 840 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → ARC → T45→ → 6× → 3× → SAW → T45→ → SAW | **71931** (S+) | **188671** (S+) | 0s | 498/s | 8991/23584 | Balanced |
| 2 | 6× → 3× → SAW → T45→ → 6× → 3× → HOM → SAW | **70035** (S+) | **162165** (S+) | 0s | 557/s | 8754/20271 | Balanced |
| 3 | 6× → ARC → T45→ → 6× → 6× → SAW → T45→ → SAW | **63433** (S+) | **166375** (S+) | 0s | 479/s | 7929/20797 | Balanced |
| 4 | 6× → FLR → T45→ → 6× → 3× → SAW → T45→ → SAW | **63338** (S+) | **166033** (S+) | 0s | 437/s | 7917/20754 | Balanced |
| 5 | 6× → 3× → SAW → T45→ → 6× → 6× → HOM → SAW | **62297** (S+) | **144547** (S+) | 0s | 542/s | 7787/18068 | Balanced |
| 6 | 6× → ARC → T45→ → 6× → 3× → SAW → T45→ → FLR | **62161** (S+) | **150175** (S+) | 0s | 529/s | 7770/18772 | Balanced |
| 7 | 6× → 6× → SAW → T45→ → 6× → 3× → HOM → SAW | **60807** (S+) | **140835** (S+) | 0s | 530/s | 7601/17604 | Balanced |
| 8 | 6× → ARC → T45→ → 6× → 6× → HVY → HOM → SAW | **59729** (S+) | **136166** (S+) | 0s | 259/s | 7466/17021 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → PRC → ARC → KIL→ → 6× → PRC → 3× → FLK | **445** (B) | **2663128** (S+) | 5.4s | 1010/s | 56/332891 | Swarm Clear |
| 2 | 6× → PRC → ARC → KIL→ → 6× → 6× → PRC → FLK | **427** (B) | **2343946** (S+) | 5.6s | 969/s | 53/292993 | Swarm Clear |
| 3 | 6× → 3× → SAW → KIL→ → 6× → PRC → 3× → FLK | **1987** (S+) | **2115752** (S+) | 1.2s | 1054/s | 248/264469 | Swarm Clear |
| 4 | 6× → PRC → FLK → KIL→ → 6× → PRC → 3× → FLK | **477** (B) | **2099554** (S+) | 5s | 794/s | 60/262444 | Swarm Clear |
| 5 | 6× → PRC → ARC → KIL→ → 6× → PRC → 2× → FLK | **461** (B) | **1994972** (S+) | 5.2s | 703/s | 58/249372 | Swarm Clear |
| 6 | 6× → PRC → ARC → KIL→ → 6× → HVY → PRC → FLK | **462** (B) | **1892431** (S+) | 5.2s | 360/s | 58/236554 | Swarm Clear |
| 7 | 6× → 3× → SAW → KIL→ → 6× → 6× → PRC → FLK | **1931** (S+) | **1882291** (S+) | 1.2s | 1025/s | 241/235286 | Swarm Clear |
| 8 | 6× → PRC → FLK → KIL→ → 6× → 6× → PRC → FLK | **462** (B) | **1864729** (S+) | 5.2s | 768/s | 58/233091 | Swarm Clear |

## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)

| Module | Kind | Top-60 ST | Top-60 Swarm | Status |
| --- | --- | --- | --- | --- |
| Rivet Bolt (`RVT`) | projectile | 11/60 | 1/60 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 4/60 | 36/60 | Swarm Specialist |
| Incendiary Flare (`FLR`) | projectile | 20/60 | 1/60 | Boss Specialist |
| Arc Spark (`ARC`) | projectile | 17/60 | 18/60 | Healthy |
| Sawtooth Disc (`SAW`) | projectile | 40/60 | 32/60 | Healthy |
| Napalm Canister (`NAP`) | projectile | 1/60 | 0/60 | Boss Specialist |
| Heavy Shot (`HVY`) | modifier | 15/60 | 6/60 | Boss Specialist |
| Homing Seeker (`HOM`) | modifier | 17/60 | 0/60 | Boss Specialist |
| Piercing Tip (`PRC`) | modifier | 0/60 | 36/60 | Swarm Specialist |
| Ricochet Rim (`RIC`) | modifier | 0/60 | 3/60 | Swarm Specialist |
| Rapid Fire (`RPD`) | modifier | 10/60 | 3/60 | Boss Specialist |
| Double Shot (`2×`) | multicast | 4/60 | 5/60 | Healthy |
| Triple Fan (`3×`) | multicast | 33/60 | 24/60 | Healthy |
| 6-Way Nova (`6×`) | multicast | 45/60 | 54/60 | Dominant Staple |
| On Hit (`HIT→`) | trigger | 0/60 | 0/60 | Unused (Buff/Rework) |
| On Kill (`KIL→`) | trigger | 0/60 | 40/60 | Swarm Specialist |
| 0.45s Fuse (`T45→`) | trigger | 33/60 | 0/60 | Boss Specialist |

## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)

> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Endless Tier 3 Swarm salvos (52 dmg / 488 acc) and Tier 3 Boss Heavy salvos (97 dmg / 592 acc).

| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zero-Start Baseline (0 Cubes · 0 Relics) | 100+0 | 0% / 0% | **100** (D) | **100** (D) | **100** (D) | 99 | 0/0 Syn · 0 Plain | Baseline |
| Unactivated 9-Cube Synergy Grid (Ace iLvl 3 · 0/9 Active) | 220+128 | 47% / 44% | **1341** (B) | **788** (B) | **1028** (B) | 371 | 0/9 Syn · 0 Plain | Swarm Tank |
| High-Output Plain Grid (9 Ace Plain iLvl 3 · 0 Relics) | 175+160 | 63% / 49% | **2233** (A) | **1017** (B) | **1507** (A) | 376 | 0/0 Syn · 9 Plain | Swarm Tank |
| Activated Hybrid Synergy Grid (9 Ace iLvl 3 · 9/9 Active) | 301+282 | 59% / 43% | **3012** (A) | **1588** (A) | **2187** (A) | 620 | 9/9 Syn · 0 Plain | Swarm Tank |
| Synergy Master Tri-Core (9 Ace iLvl 3 · TriCore + Aegis + Baffle) | 329+394 | 68% / 52% | **8301** (S+) | **3630** (S) | **5489** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |
| Pure Armor Ironclad (9 Ace ARM iLvl 3 · Bulwark + Baffle + Scarf) | 145+0 | 85% / 0% | **4075** (S) | **832** (B) | **1841** (A) | 301 | 9/9 Syn · 0 Plain | Swarm Tank |
| Evasion Ghostwing (6 EVA / 3 SHD Ace iLvl 3 · Ghostwing + Dynamo + Scarf) | 100+170 | 0% / 79% | **2425** (A) | **1864** (A) | **2126** (A) | 269 | 9/9 Syn · 0 Plain | Balanced Defense |
| Pure Shield Dynamo (9 Ace SHD iLvl 3 · Dynamo + Aegis + Siphon) | 100+1035 | 0% / 0% | **2961** (A) | **2881** (S) | **2921** (S) | 1200 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Hull Dreadnought (6 HUL / 3 ARM Ace iLvl 3 · Rivets + Baffle + Scarf) | 952+0 | 70% / 0% | **4085** (S) | **2201** (S) | **2999** (S) | 1283 | 9/9 Syn · 0 Plain | Swarm Tank |
| Endgame Legendary Synergy (9 Mythic iLvl 7 · TriCore + Aegis + Baffle) | 584+782 | 81% / 69% | **41747** (S+) | **13588** (S+) | **23817** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |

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

> Modeled across Waves 1–4 (29 regular mobs + 3 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **3.62** (plus **7.72%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (29 kills) | 5.28% | 1.53 | 77.8% | 20.2% | 2% | 0% | Boss Tier |
| Elite Ace (3 kills) | 24.7% | 0.74 | 28.3% | 53.2% | 16.4% | 2.2% | Boss Tier |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 26.3% | 61.9% | 11.8% | Boss Tier |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.35 | 15.5% | 55.7% | 25.2% | 3.7% | Boss Tier |
| Boss Timeless Relic Roll | 7.72% | 0.08 | — | — | — | 100.0% | Timeless |

## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)

> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Waves 1–4 | Tabby Scout (Campaign) | **Lv 1** (drops iLvl 1) | 52 HP | 14 dmg / 240 acc | Starter 3s · Std iLvl 1 | **0.4s** (124 DPS) | **100 EHP** (0 cubes) |
| Wave 5 | Baron von Whiskers (Boss 1) | **Lv 1** (drops iLvl 1) | 2400 HP | 48 dmg / 340 acc | Campaign 4s · Brass iLvl 1 | **11.5s** (209 DPS) | **181 EHP** (3 cubes) |
| Waves 6–10 | Dreadnought Mk.2 (Endless Boss 2) | **Lv 2** (drops iLvl 2) | 4920 HP | 68 dmg / 449 acc | Endless 5s · Ace iLvl 2 | **13.8s** (357 DPS) | **633 EHP** (6 cubes) |
| Waves 11–15 | Dreadnought Mk.3 (Endless Boss 3) | **Lv 3** (drops iLvl 3) | 10086 HP | 97 dmg / 592 acc | Endless 6s · Ace iLvl 3 | **16.6s** (606 DPS) | **2029 EHP** (9 cubes) |
| Waves 21–25 | Dreadnought Mk.5 (Endless Boss 5) | **Lv 5** (drops iLvl 5) | 42386 HP | 195 dmg / 1032 acc | Endgame 8s · Leg iLvl 5 | **16.3s** (2599 DPS) | **4308 EHP** (9 cubes) |
