# Winghound — Automated Balance & Theorycraft Report

> Generated automatically via `npm run balance` in **1140ms** · Evaluated **6406** builds + **10,000** 5-wave loot sorties directly through the production compilers.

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
| PASS | Parent -90% penalty inherits across Depth 0 → 1 → 2 | D0=0.1x (2 dmg), D1=0.09x (2 dmg), D2=0.198x (4 dmg) |
| PASS | Parent multicast penalty (Twin 0.85×) inherits into On-Hit child | D0=0.85x (14 dmg), D1=0.765x (17 dmg, expected 17) |
| PASS | Weapon chassis baseStats.damageMult (1.24×) does not double-compound | D0=20, D1=20, D2=20 (expected 20 at all 3 depths) |
| PASS | Trailing modifiers/triggers never wrap and add 0 cooldown overhead | Clean=16 dmg @ 0.19s vs Trailing=16 dmg @ 0.19s (unused: 1,2,3) |
| PASS | 1,000-sample weapon fuzzer: contiguous leading locks (0..k), never penultimate/last, +1 iLvl bonus | 1,000 / 1,000 dropped weapons valid |
| PASS | Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers) | Blocks=1, P1=1x (16 dmg), P2=2x (17 dmg), Matches [P1+Trig+Multi+P2]=true |
| PASS | Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast | Blocks=1, Primary=2x Flak Canister, UnusedSlots=1 |
| PASS | Defense hard caps strictly < 100% & Boss-only Relic drop <= 10% | MaxArm=90% (cap 90%), MaxEva=85% (cap 85%), BossRelic=8% |
| PASS | PoE Evasion Entropy converges cleanly with zero unlucky hit streaks | Target=75.0% -> Observed=75.00%, MaxConsecutiveHits=1 |
| PASS | Activated Cube Synergies beat unactivated grids & High-Output Plain builds reach A/S tier | Unact(0/9)=741 (B) < Plain(9H-O)=1009 (A) < Active(9/9)=1610 (A) |
| PASS | Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits | Hull=100, ES=0, Wave1HitsToDie=7.1 |
| PASS | Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately | 4×4 cells=16, ActiveSynergies=15/15, Plain=1 |
| PASS | Item Level vs Rarity monotonicity: iLvl(L+1, R) > iLvl(L, R+1) > iLvl(L, R) across all 39 item archetypes | 903/903 deterministic comparisons strictly monotonic (iLvl 1–8) |
| PASS | Legendary Defensive Relics remain timeless (no itemLevel, invariant effects) | 9/9 Relics verified level-agnostic & Legendary |
| PASS | Boss-Tier Level ↔ iLvl coupling: W1–5=Lv 1, Endless W6–10=Lv 2, +1 every bossfight | Waves 1–25 verified (W1–5=Lv1, W6–10=Lv2, W21–25=Lv5) · 135/135 drops matched tier iLvl |
| PASS | 10,000-sortie Tight Loot Economy: ~5% mobs (0% Leg), ~25% elites, 1–2 boss drops (high Ace+) | Mob=5.21% (0 Leg), Elite=24.8%, Boss=1.35 (73.8% Ace+, 7.98% Relic), Total/5W=3.60 |
| PASS | Harsh Level Scaling: Starter kit struggles vs Lv 5 & unmitigated Lv 5 is lethal, while mitigated Lv 5 holds | Lv1 Tabby=0.41s, Starter vs Lv5 Tabby=7.2s, Naked Lv5=0.51 heavy / 1.75 pellet hits, Lv2 Boss=12.7s, Lv5 Boss=14.7s (Mitigated=13.9 heavy hits) |
| PASS | All 9 Projectile Archetypes carry distinct signature mechanics & zone radius caps hold | RVT, FLK, FLR, ARC, SAW, NAP(92->103px), GLV(Return +25%), MNE(Prox 50px), VTX(Pull 122->136px) |
| PASS | Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms | 2×HVY+NAP ST=105/SW=285 (Swarm Clear), Nova+HVY+NAP ST=58/SW=254 vs 2×HVY+RVT ST=134 & 2×HVY+SAW ST=131 |
| PASS | Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag | Solo NAP=0.999s (1.00/s), Rapid+NAP=0.741s, Multi[ARC/NAP]=0.15s/0.969s (Fast=0.794s, Slow=1.126s), Trig[RVT→ARC vs RVT→NAP]=0.23s vs 0.653s |
| PASS | High-iLvl Weapon Slot Scaling: iLvl 1 caps <= 7 slots; iLvl 5+ Pinnacle reaches 9–10 slots | iLvl1 Leg max=7s, iLvl3 Leg saw 9s=true, iLvl5 Leg max=10s (cap 10) |
| PASS | Deadeye Lens + On-Crit synergy: 0% crit parent gains nothing; Deadeye+Rivet→Crit spikes cleanly | Arc(0%crit)→CRT→SAW=55 vs Bare Arc=89 · Deadeye+RVT→CRT→SAW=187 vs Deadeye+RVT=122 |
| PASS | Sniper Choke tightens Triple Fan Boss DPS (+15%+) without collapsing 6-Way Nova ring | Tri+RVT=121 -> Choke+Tri+RVT=147 ST DPS · Choke+Nova pattern=ring |
| PASS | Heavy Drift slows rounds, extends lifetime, and strictly obeys Napalm 115px cap | Speed 486->225, Life 1.05s->2.67s, Zone 115px (<=115px) |
| PASS | Splitting Fork spikes Swarm clear & Magneto-Snare/Sky-Mine caps hold (6 vortices / 18 mines) | Fork+RVT SW=149 vs Bare=96 · Nova+VTX ST=58/SW=152 · Caps=6/18 |
| PASS | On-Expire trigger amplifies Sky-Mine & Glaive payoffs while enforcing heavy trigger cast-time drag | MNE→EXP→FLK SW=278 vs Bare MNE=180 · GLV→EXP→ARC 0.496s vs NAP 0.919s |
| PASS | Outlier Rebalance: Choked Tri-Fan beats 6-Way Nova on Boss ST & buffed On-Hit rivals Fuse | Choke+Tri+SAW=145 > Nova+HVY+SAW=90 · RVT→HIT→SAW=131 vs RVT→FUSE→SAW=135 |
| PASS | Area-Level Defense Decay: 50% Lv1 Armor & Evasion smoothly drop across Area Lv 1→5 | EVA 420: Lv1=50% → Lv2=41% → Lv3=33% → Lv4=26% → Lv5=20% · ARM 140: Lv1=50% → Lv2=41% → Lv3=33% → Lv4=26% → Lv5=20% |
| PASS | Compact Offset-Slot Archetypes honor lower caps (5–7s) & compete with 6-slot standard frames | Caps[Bulldog=6s<=6, Spitfire=7s<=7, Monolith=5s<=5, min=5] · 4s Bulldog ST=774 vs 6s Sopwith ST=601 |
| PASS | Endless Drop Density Normalization (W6+ throttled, W1–5 intact) & +15% Enemy Bullet Speed | Density[W1=1, W4=1, W6=0.56, W7=0.494, W12=0.37] · EndlessDiminish[1→0.52→0.22] · BulletSpd=1.15× |

## 2. Automated Balance Alerts

- **Alert**: On-Kill underperforms On-Hit in 3-slot Swarm (418 vs 513 DPS) — consider buffing On-Kill payload multiplier.
- **Alert**: 126 explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: GLV → KIL→ → 6× → PRC → MNE → KIL→ → 6× → ARC (911/s).
- **Alert**: Unused module alert: "Napalm Canister" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "Magneto-Snare" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Dominant staple alert: "Piercing Tip" appears in 0/60 top ST and 51/60 top Swarm builds.
- **Alert**: Unused module alert: "Ricochet Rim" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "Splitting Fork" appeared in 0 / 120 top Single-Target & Swarm builds.
- **Alert**: Unused module alert: "On Crit" appeared in 0 / 120 top Single-Target & Swarm builds.

## 3. Curated Archetype Benchmarks

| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- |
| Starter 3s (iLvl 1) · Rivet → On-Hit → Arc | **128** (A) | **176** (B) | 18.8s | 8/s | 43/59 | Boss / Single |
| Early 3s (iLvl 1) · Twin + Heavy + Flak | **109** (B) | **359** (S) | 22s | 5/s | 36/120 | Swarm Clear |
| Early 3s (iLvl 1) · Flak → On-Kill → Flak | **55** (C) | **497** (S+) | 43.6s | 4/s | 18/166 | Swarm Clear |
| Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial) | **122** (A) | **323** (S) | 19.7s | 2/s | 41/108 | Swarm Clear |
| Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth | **135** (A) | **229** (A) | 17.8s | 6/s | 45/76 | Balanced |
| Mid 4s (iLvl 3) · Homing + Tri-Fan + Arc | **372** (S) | **754** (A) | 6.5s | 11/s | 93/189 | Balanced |
| Mid 5s (iLvl 5) · Heavy + Rivet → On-Hit → Twin + Flak | **950** (S+) | **2438** (S+) | 2.5s | 8/s | 190/488 | Balanced |
| Mid 5s (iLvl 5) · Tri-Fan + Heavy + Napalm → On-Kill → Flare | **482** (S) | **2770** (S+) | 5s | 5/s | 96/554 | Swarm Clear |
| Mid 5s (iLvl 5) · Pierce + Sawtooth → On-Kill → Nova + Flare | **251** (A) | **11204** (S+) | 9.6s | 56/s | 50/2241 | Swarm Clear |
| Endgame 8s Boss (iLvl 7) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare | **5630** (S+) | **17585** (S+) | 0.4s | 11/s | 704/2198 | Swarm Clear |
| Endgame 8s Swarm (iLvl 7) · Pierce + Twin + Flak → Kill → Nova + Heavy + Flare | **634** (A) | **100604** (S+) | 3.8s | 134/s | 91/14372 | Swarm Clear |
| Mid 4s (iLvl 3) · Deadeye + Rivet → On-Crit → Sawtooth (Crit Sniper) | **410** (S) | **694** (A) | 5.9s | 5/s | 103/174 | Boss / Single |
| Mid 4s (iLvl 3) · Choke + Tri-Fan + Gyro-Glaive (Return Cut) | **394** (S) | **852** (S) | 6.1s | 6/s | 99/213 | Balanced |
| Mid 5s (iLvl 5) · Drift + Magneto-Snare → On-Expire → Twin + Sky-Mine | **870** (S+) | **2347** (S+) | 2.8s | 4/s | 174/469 | Balanced |
| Endgame 8s Stress (iLvl 7) · Nova + Arc → Hit → Nova + Arc → Hit → Saw | **2496** (S+) | **41759** (S+) | 1s | 215/s | 312/5220 | Swarm Clear |
| Pinnacle 10s Boss (iLvl 7) · Deadeye + Choke + Tri + Rivet → Crit → Heavy + Twin + Glaive → Expire → Saw | **25300** (S+) | **52944** (S+) | 0.1s | 23/s | 2530/5294 | Balanced |

## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · 3780 legal combos)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | RPD → RPD → FLR | **196** (S) | **309** (A) | 12.2s | 8/s | 65/103 | Balanced |
| 2 | CRT → RPD → RVT | **190** (S) | **190** (B) | 12.6s | 7/s | 63/63 | Boss / Single |
| 3 | RVT → EXP→ → FLR | **182** (S) | **236** (A) | 13.2s | 8/s | 61/79 | Boss / Single |
| 4 | HVY → RPD → RVT | **182** (S) | **182** (B) | 13.2s | 7/s | 61/61 | Boss / Single |
| 5 | ARC → EXP→ → FLR | **180** (S) | **291** (A) | 13.3s | 8/s | 60/97 | Balanced |
| 6 | HVY → RPD → FLR | **170** (S) | **258** (A) | 14.1s | 5/s | 57/86 | Balanced |
| 7 | HVY → RPD → ARC | **169** (S) | **311** (S) | 14.2s | 7/s | 56/104 | Balanced |
| 8 | RVT → EXP→ → RVT | **167** (S) | **167** (B) | 14.4s | 8/s | 56/56 | Boss / Single |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PRC → 3× → MNE | **87** (B) | **646** (S+) | 27.6s | 5/s | 29/215 | Swarm Clear |
| 2 | 6× → PRC → MNE | **34** (D) | **618** (S+) | 70.6s | 9/s | 11/206 | Swarm Clear |
| 3 | 3× → 3× → MNE | **124** (A) | **599** (S+) | 19.4s | 14/s | 41/200 | Swarm Clear |
| 4 | 6× → 3× → MNE | **68** (C) | **580** (S+) | 35.3s | 24/s | 23/193 | Swarm Clear |
| 5 | 3× → 3× → FLK | **127** (A) | **570** (S+) | 18.9s | 18/s | 42/190 | Swarm Clear |
| 6 | PRC → PRC → MNE | **56** (C) | **567** (S+) | 42.9s | 2/s | 19/189 | Swarm Clear |
| 7 | 6× → 3× → SAW | **125** (A) | **566** (S+) | 19.2s | 27/s | 42/189 | Swarm Clear |
| 8 | PRC → 3× → FLK | **82** (B) | **565** (S+) | 29.3s | 7/s | 27/188 | Swarm Clear |

### Weakest 3-Slot Traps
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | ARC → CRT→ → NAP | **25** (D) | **47** (D) | 96s | 2/s | 8/16 | Balanced |
| 2 | ARC → KIL→ → NAP | **25** (D) | **233** (A) | 96s | 2/s | 8/78 | Swarm Clear |
| 3 | 6× → 6× → NAP | **27** (D) | **124** (C) | 88.9s | 13/s | 9/41 | Swarm Clear |
| 4 | GLV → KIL→ → NAP | **28** (D) | **320** (S) | 85.7s | 2/s | 9/107 | Swarm Clear |
| 5 | FLK → CRT→ → NAP | **28** (D) | **82** (D) | 85.7s | 1/s | 9/27 | Swarm Clear |

## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 5 · 1350 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6× → HVY → 3× → HOM → SAW | **2590** (S+) | **5887** (S+) | 0.9s | 34/s | 518/1177 | Balanced |
| 2 | 6× → DRF → 3× → HOM → SAW | **2331** (S+) | **5298** (S+) | 1s | 34/s | 466/1060 | Balanced |
| 3 | 3× → 3× → 2× → HOM → SAW | **2257** (S+) | **4852** (S+) | 1.1s | 38/s | 451/970 | Balanced |
| 4 | 6× → HVY → 3× → HOM → FLR | **2141** (S+) | **3768** (S+) | 1.1s | 41/s | 428/754 | Balanced |
| 5 | CRT → CRT → RPD → 3× → RVT | **2109** (S+) | **2366** (S+) | 1.1s | 20/s | 422/473 | Boss / Single |
| 6 | CHK → 3× → 3× → 2× → SAW | **2100** (S+) | **5514** (S+) | 1.1s | 38/s | 420/1103 | Balanced |
| 7 | HVY → 3× → 3× → HOM → SAW | **2100** (S+) | **4514** (S+) | 1.1s | 19/s | 420/903 | Balanced |
| 8 | 3× → RVT → EXP→ → 3× → SAW | **2092** (S+) | **5436** (S+) | 1.1s | 34/s | 418/1087 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PRC → ARC → KIL→ → PRC → MNE | **193** (B) | **33318** (S+) | 12.4s | 14/s | 39/6664 | Swarm Clear |
| 2 | GLV → KIL→ → 6× → PRC → MNE | **158** (B) | **32767** (S+) | 15.2s | 27/s | 32/6553 | Swarm Clear |
| 3 | SAW → KIL→ → 6× → PRC → MNE | **198** (B) | **31969** (S+) | 12.1s | 27/s | 40/6394 | Swarm Clear |
| 4 | 3× → SAW → KIL→ → PRC → MNE | **393** (S) | **28813** (S+) | 6.1s | 18/s | 79/5763 | Swarm Clear |
| 5 | GLV → KIL→ → PRC → 3× → MNE | **168** (B) | **28684** (S+) | 14.3s | 15/s | 34/5737 | Swarm Clear |
| 6 | SAW → KIL→ → PRC → 3× → MNE | **213** (A) | **28251** (S+) | 11.3s | 15/s | 43/5650 | Swarm Clear |
| 7 | PRC → ARC → KIL→ → PRC → FLK | **242** (A) | **26645** (S+) | 9.9s | 18/s | 48/5329 | Swarm Clear |
| 8 | 6× → SAW → KIL→ → PRC → MNE | **265** (A) | **25379** (S+) | 9.1s | 25/s | 53/5076 | Swarm Clear |

## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 7 · 1260 beam candidates)

### Top Single-Target (Boss)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 3× → RVT → EXP→ → 3× → 3× → 2× → HOM → SAW | **24638** (S+) | **58475** (S+) | 0.1s | 138/s | 3080/7309 | Balanced |
| 2 | 3× → ARC → T45→ → 3× → 3× → 2× → HOM → SAW | **24435** (S+) | **52646** (S+) | 0.1s | 144/s | 3054/6581 | Balanced |
| 3 | 3× → RVT → T45→ → 3× → 3× → 2× → HOM → SAW | **24172** (S+) | **51244** (S+) | 0.1s | 142/s | 3022/6406 | Balanced |
| 4 | 3× → RVT → EXP→ → HVY → 3× → 3× → 2× → SAW | **23440** (S+) | **90995** (S+) | 0.1s | 136/s | 2930/11374 | Swarm Clear |
| 5 | 3× → RVT → EXP→ → HVY → 3× → 3× → HOM → SAW | **23389** (S+) | **55459** (S+) | 0.1s | 73/s | 2924/6932 | Balanced |
| 6 | 3× → ARC → T45→ → HVY → 3× → 3× → 2× → SAW | **23240** (S+) | **81608** (S+) | 0.1s | 143/s | 2905/10201 | Swarm Clear |
| 7 | 3× → ARC → T45→ → HVY → 3× → 3× → HOM → SAW | **23218** (S+) | **50029** (S+) | 0.1s | 76/s | 2902/6254 | Balanced |
| 8 | ARC → EXP→ → HVY → 3× → 3× → 2× → HOM → SAW | **23146** (S+) | **49651** (S+) | 0.1s | 57/s | 2893/6206 | Balanced |

### Top Swarm (Wave Clear)
| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GLV → KIL→ → PRC → FLK → KIL→ → 6× → PRC → MNE | **377** (B) | **3945254** (S+) | 6.4s | 217/s | 47/493157 | Swarm Clear |
| 2 | GLV → KIL→ → PRC → MNE → KIL→ → 6× → PRC → MNE | **340** (B) | **3586793** (S+) | 7.1s | 196/s | 43/448349 | Swarm Clear |
| 3 | GLV → KIL→ → 6× → PRC → MNE → KIL→ → PRC → MNE | **325** (B) | **3557886** (S+) | 7.4s | 175/s | 41/444736 | Swarm Clear |
| 4 | GLV → KIL→ → PRC → FLK → KIL→ → PRC → 3× → MNE | **390** (B) | **3192374** (S+) | 6.2s | 117/s | 49/399047 | Swarm Clear |
| 5 | GLV → KIL→ → PRC → 3× → MNE → KIL→ → PRC → MNE | **342** (B) | **2923581** (S+) | 7s | 108/s | 43/365448 | Swarm Clear |
| 6 | GLV → KIL→ → PRC → MNE → KIL→ → PRC → 3× → MNE | **351** (B) | **2904310** (S+) | 6.8s | 105/s | 44/363039 | Swarm Clear |
| 7 | PRC → ARC → KIL→ → PRC → MNE → KIL→ → PRC → MNE | **361** (B) | **2829533** (S+) | 6.6s | 81/s | 45/353692 | Swarm Clear |
| 8 | PRC → RVT → KIL→ → PRC → MNE → KIL→ → PRC → MNE | **402** (B) | **2774788** (S+) | 6s | 79/s | 50/346849 | Swarm Clear |

## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)

| Module | Kind | Top-60 ST | Top-60 Swarm | Status |
| --- | --- | --- | --- | --- |
| Rivet Bolt (`RVT`) | projectile | 28/60 | 1/60 | Boss Specialist |
| Flak Canister (`FLK`) | projectile | 0/60 | 21/60 | Swarm Specialist |
| Incendiary Flare (`FLR`) | projectile | 12/60 | 1/60 | Boss Specialist |
| Arc Spark (`ARC`) | projectile | 14/60 | 7/60 | Boss Specialist |
| Sawtooth Disc (`SAW`) | projectile | 34/60 | 10/60 | Boss Specialist |
| Napalm Canister (`NAP`) | projectile | 0/60 | 0/60 | Unused (Buff/Rework) |
| Gyro-Glaive (`GLV`) | projectile | 0/60 | 24/60 | Swarm Specialist |
| Clockwork Sky-Mine (`MNE`) | projectile | 0/60 | 45/60 | Swarm Specialist |
| Magneto-Snare (`VTX`) | projectile | 0/60 | 0/60 | Unused (Buff/Rework) |
| Heavy Shot (`HVY`) | modifier | 24/60 | 2/60 | Boss Specialist |
| Homing Seeker (`HOM`) | modifier | 23/60 | 0/60 | Boss Specialist |
| Piercing Tip (`PRC`) | modifier | 0/60 | 51/60 | Dominant Staple |
| Ricochet Rim (`RIC`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Rapid Fire (`RPD`) | modifier | 16/60 | 3/60 | Boss Specialist |
| Deadeye Lens (`CRT`) | modifier | 8/60 | 0/60 | Boss Specialist |
| Sniper Choke (`CHK`) | modifier | 2/60 | 0/60 | Boss Specialist |
| Heavy Drift (`DRF`) | modifier | 2/60 | 4/60 | Swarm Specialist |
| Splitting Fork (`FRK`) | modifier | 0/60 | 0/60 | Unused (Buff/Rework) |
| Double Shot (`2×`) | multicast | 18/60 | 5/60 | Boss Specialist |
| Triple Fan (`3×`) | multicast | 39/60 | 18/60 | Boss Specialist |
| 6-Way Nova (`6×`) | multicast | 5/60 | 22/60 | Swarm Specialist |
| On Hit (`HIT→`) | trigger | 0/60 | 1/60 | Swarm Specialist |
| On Kill (`KIL→`) | trigger | 0/60 | 40/60 | Swarm Specialist |
| 0.45s Fuse (`T45→`) | trigger | 10/60 | 0/60 | Boss Specialist |
| On Crit (`CRT→`) | trigger | 0/60 | 0/60 | Unused (Buff/Rework) |
| On Expire (`EXP→`) | trigger | 20/60 | 0/60 | Boss Specialist |

## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)

> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Endless Tier 3 Swarm salvos (52 dmg / 928 acc) and Tier 3 Boss Heavy salvos (97 dmg / 1049 acc).

| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zero-Start Baseline (0 Cubes · 0 Relics) | 100+0 | 0% / 0% | **100** (D) | **100** (D) | **100** (D) | 99 | 0/0 Syn · 0 Plain | Baseline |
| Unactivated 9-Cube Synergy Grid (Ace iLvl 3 · 0/9 Active) | 220+128 | 41% / 26% | **892** (B) | **616** (B) | **741** (B) | 366 | 0/9 Syn · 0 Plain | Balanced Defense |
| High-Output Plain Grid (9 Ace Plain iLvl 3 · 0 Relics) | 175+160 | 57% / 30% | **1349** (A) | **754** (B) | **1009** (A) | 368 | 0/0 Syn · 9 Plain | Swarm Tank |
| Activated Hybrid Synergy Grid (9 Ace iLvl 3 · 9/9 Active) | 301+282 | 52% / 25% | **2115** (A) | **1226** (A) | **1610** (A) | 612 | 9/9 Syn · 0 Plain | Swarm Tank |
| Synergy Master Tri-Core (9 Ace iLvl 3 · TriCore + Aegis + Baffle) | 329+394 | 62% / 33% | **5199** (S) | **2647** (S) | **3710** (S) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |
| Pure Armor Ironclad (9 Ace ARM iLvl 3 · Bulwark + Baffle + Scarf) | 145+0 | 81% / 0% | **4075** (S) | **659** (B) | **1639** (A) | 282 | 9/9 Syn · 0 Plain | Swarm Tank |
| Evasion Ghostwing (6 EVA / 3 SHD Ace iLvl 3 · Ghostwing + Dynamo + Scarf) | 100+170 | 0% / 63% | **1382** (A) | **1216** (A) | **1296** (A) | 269 | 9/9 Syn · 0 Plain | Balanced Defense |
| Pure Shield Dynamo (9 Ace SHD iLvl 3 · Dynamo + Aegis + Siphon) | 100+1035 | 0% / 0% | **2961** (S) | **2881** (S) | **2921** (S) | 1200 | 9/9 Syn · 0 Plain | Boss / Heavy Tank |
| Hull Dreadnought (6 HUL / 3 ARM Ace iLvl 3 · Rivets + Baffle + Scarf) | 952+0 | 64% / 0% | **3575** (S) | **1981** (S) | **2661** (S) | 1269 | 9/9 Syn · 0 Plain | Swarm Tank |
| Endgame Legendary Synergy (9 Mythic iLvl 7 · TriCore + Aegis + Baffle) | 584+782 | 77% / 49% | **20801** (S+) | **8579** (S+) | **13359** (S+) | 1200 | 9/9 Syn · 0 Plain | Swarm Tank |

## 9. Item Level vs. Rarity Power Ladder (iLvl 1–10)

> Scaling rule: **+20% compounding per iLvl** vs. **~14% per Rarity step** (Standard 1.00× / Brass-Forged 1.14× / Ace-Grade 1.30× / Legendary 1.48×). Every `iLvl (L+1)` item of rarity `R` strictly beats both `iLvl L` of rarity `R` (+20%) and `iLvl L` of rarity `R+1` (+5.2%–5.4%). Relics remain timeless (excluded from iLvl).

| Item Level | Standard (1.00×) | Brass-Forged (1.14×) | Ace-Grade (1.30×) | Legendary (1.48×) |
| --- | --- | --- | --- | --- |
| iLvl 1 | **1.00×** (16 dmg · 65 ARM) | **1.14×** (18 dmg · 74 ARM) | **1.30×** (21 dmg · 85 ARM) | **1.48×** (24 dmg · 96 ARM) |
| iLvl 2 | **1.20×** (19 dmg · 78 ARM) | **1.37×** (22 dmg · 89 ARM) | **1.56×** (25 dmg · 101 ARM) | **1.78×** (28 dmg · 115 ARM) |
| iLvl 3 | **1.44×** (23 dmg · 94 ARM) | **1.64×** (26 dmg · 107 ARM) | **1.87×** (30 dmg · 122 ARM) | **2.13×** (34 dmg · 139 ARM) |
| iLvl 4 | **1.73×** (28 dmg · 112 ARM) | **1.97×** (32 dmg · 128 ARM) | **2.25×** (36 dmg · 146 ARM) | **2.56×** (41 dmg · 166 ARM) |
| iLvl 5 | **2.07×** (33 dmg · 135 ARM) | **2.36×** (38 dmg · 154 ARM) | **2.70×** (43 dmg · 175 ARM) | **3.07×** (49 dmg · 199 ARM) |
| iLvl 6 | **2.49×** (40 dmg · 162 ARM) | **2.84×** (45 dmg · 184 ARM) | **3.23×** (52 dmg · 210 ARM) | **3.68×** (59 dmg · 239 ARM) |
| iLvl 7 | **2.99×** (48 dmg · 194 ARM) | **3.40×** (54 dmg · 221 ARM) | **3.88×** (62 dmg · 252 ARM) | **4.42×** (71 dmg · 287 ARM) |
| iLvl 8 | **3.58×** (57 dmg · 233 ARM) | **4.08×** (65 dmg · 266 ARM) | **4.66×** (75 dmg · 303 ARM) | **5.30×** (85 dmg · 345 ARM) |
| iLvl 9 | **4.30×** (69 dmg · 279 ARM) | **4.90×** (78 dmg · 319 ARM) | **5.59×** (89 dmg · 363 ARM) | **6.36×** (102 dmg · 414 ARM) |
| iLvl 10 | **5.16×** (83 dmg · 335 ARM) | **5.88×** (94 dmg · 382 ARM) | **6.71×** (107 dmg · 436 ARM) | **7.64×** (122 dmg · 496 ARM) |

## 10. Simulated 5-Wave Tight Loot Economy (10,000 Sorties)

> Modeled across Waves 1–4 (29 regular mobs + 3 Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **3.60** (plus **7.98%** chance for a timeless Boss Relic).

| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Regular Squadron (29 kills) | 5.21% | 1.51 | 77.2% | 20.8% | 2% | 0% | Boss Tier |
| Elite Ace (3 kills) | 24.8% | 0.74 | 28% | 53.3% | 16.7% | 1.9% | Boss Tier |
| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | 0% | 26.2% | 62.4% | 11.4% | Boss Tier |
| Boss Bonus Spoil (35% roll) | 35.0% | 0.35 | 14.5% | 56.1% | 25.3% | 4.1% | Boss Tier |
| Boss Timeless Relic Roll | 7.98% | 0.08 | — | — | — | 100.0% | Timeless |

## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)

> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.

| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Waves 1–4 | Tabby Scout (Campaign) | **Lv 1** (drops iLvl 1) | 52 HP | 14 dmg / 420 acc | Starter 3s · Std iLvl 1 | **0.4s** (128 DPS) | **100 EHP** (0 cubes) |
| Wave 5 | Baron von Whiskers (Boss 1) | **Lv 1** (drops iLvl 1) | 2400 HP | 48 dmg / 520 acc | Campaign 4s · Brass iLvl 1 | **11.5s** (209 DPS) | **148 EHP** (3 cubes) |
| Waves 6–10 | Dreadnought Mk.2 (Endless Boss 2) | **Lv 2** (drops iLvl 2) | 4920 HP | 68 dmg / 738 acc | Endless 5s · Ace iLvl 2 | **12.7s** (387 DPS) | **488 EHP** (6 cubes) |
| Waves 11–15 | Dreadnought Mk.3 (Endless Boss 3) | **Lv 3** (drops iLvl 3) | 10086 HP | 97 dmg / 1049 acc | Endless 6s · Ace iLvl 3 | **14.9s** (675 DPS) | **1592 EHP** (9 cubes) |
| Waves 21–25 | Dreadnought Mk.5 (Endless Boss 5) | **Lv 5** (drops iLvl 5) | 42386 HP | 195 dmg / 2114 acc | Endgame 8s · Leg iLvl 5 | **14.7s** (2891 DPS) | **3162 EHP** (9 cubes) |
