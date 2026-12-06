# Winghound Live Telemetry (bal 1.10.0)

- **Generated**: 2026-12-06T09:52:27.729Z
- **Version**: v1.10.0 · balance 1.10.0 · build `b20261206-0950`
- **Status**: COMPLETED
- **Stages Recorded**: 10

## Aggregate Metrics

- **Outcomes**: 8 clear / 2 death / 0 retreat / 0 timeout (80% clear rate)
- **Input Split**: Desktop: 0 · Touch/Mobile: 10 (80% clear)
- **Avg Drops Spawned / Stage**: 2.40 (target ~1.8–2.4)
- **Avg Stage Duration**: 53.3s (Active Combat: 43.3s/stage)
- **Total Damage Dealt**: 1 760 228 (Avg Live Combat DPS: **4061**)
- **Total Damage Taken**: 965 Hull · 3424 Shield
- **Stages With Wave Events**: 4/10 (40%)
- **Max Weapon Drop Excess Over Area Lv**: 0 (strict cap held)

## Automated Balance Flags

- **BOUNTY**: 1 stage(s)
- **BOUNTY_DOUBLE_BOSS**: 1 stage(s)
- **WEAPON_ILVL_VIOLATION**: 1 stage(s)

## Stage-by-Stage Log

| Stage | Lv | Outcome | Time | Dmg Dealt | Live DPS (vs Model) | Boss DPS (vs ST) | Dmg Taken (H/ES) | Hits | Min HP | Drops (W/M/C/R) | Build Tier | Loadout | Flags |
| --- | ---: | --- | ---: | ---: | --- | --- | --- | ---: | ---: | --- | --- | --- | --- |
| D-12 Umbral Trench II | 52 | death | 18.2s | 82 741 | 4715 (0.67×) | - | 239H / 144ES | 2 | 0% | 1 (0/1/0/0) | S (7056 DPS) | Gale-Force Twin (Lv42/7s) · 7mod · 9cube | - |
| D-11 Sable Drift II | 51 | clear | 51.3s | 194 171 | 4754 (0.67×) | - | 29H / 234ES | 2 | 85% | 3 (0/0/3/0) | S (7056 DPS) | Gale-Force Twin (Lv42/7s) · 7mod · 9cube | - |
| 2-1 Silk Chasm | 11 | death | 52.6s | 220 202 | 4611 (0.65×) | - | 295H / 360ES | 4 | 0% | 2 (0/2/0/0) | S+ (7056 DPS) | Gale-Force Twin (Lv42/7s) · 7mod · 9cube | BOUNTY, BOUNTY_DOUBLE_BOSS |
| D-10 First Eclipse Anchorage | 50 | clear | 71.2s | 271 848 | 4833 (0.68×) | - | 29H / 572ES | 4 | 85% | 3 (1/1/1/0) | S (7056 DPS) | Gale-Force Twin (Lv42/7s) · 7mod · 9cube | WEAPON_ILVL_VIOLATION |
| D-9 Penumbra Gate I | 49 | clear | 57.2s | 240 876 | 5550 (0.90×) | - | 0H / 0ES | 0 | 100% | 3 (0/3/0/0) | S (6162 DPS) | Gale-Force Twin (Lv42/7s) · 7mod · 9cube | - |
| D-8 Veiled Perigee I | 48 | clear | 53.8s | 243 821 | 5923 (1.16×) | - | 0H / 0ES | 0 | 100% | 3 (1/2/0/0) | S (5127 DPS) | Gale-Force Twin (Lv42/7s) · 7mod · 9cube | - |
| D-7 Starless Gorge I | 47 | clear | 45.7s | 154 471 | 4504 (0.88×) | - | 0H / 226ES | 2 | 100% | 3 (0/1/2/0) | S (5127 DPS) | Gale-Force Twin (Lv42/7s) · 7mod · 9cube | - |
| D-6 Nocturne Reach I | 46 | clear | 52.1s | 111 856 | 2863 (0.56×) | - | 116H / 455ES | 4 | 61% | 3 (0/2/1/0) | S (5127 DPS) | Gale-Force Twin (Lv42/7s) · 7mod · 9cube | - |
| D-5 Hollow Meridian I | 45 | clear | 68.1s | 151 737 | 2555 (1.71×) | - | 0H / 760ES | 6 | 100% | 1 (0/1/0/0) | D (1496 DPS) | Gale-Force Twin (Lv42/7s) · 7mod · 9cube | - |
| D-4 Eclipse Shoal I | 44 | clear | 63.1s | 88 505 | 1649 (0.58×) | - | 257H / 673ES | 10 | 13% | 2 (0/2/0/0) | B (2823 DPS) | Gale-Force Twin (Lv42/7s) · 7mod · 9cube | - |

## Ordnance DPS Breakdown (Live Combat Telemetry)

| Projectile Archetype | Total Dmg | Share | Shots Fired | Hits | Hits/Shot | Live DPS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Clockwork Sky-Mine (MNE) | 839 529 | 47.7% | 0 | 0 | - | 1937 |
| Gyro-Glaive (GLV) | 768 962 | 43.7% | 0 | 0 | - | 1774 |
| Magneto-Snare (VTX) | 151 737 | 8.6% | 0 | 0 | - | 350 |

- **Trigger Depth Split**: Primary (D0) **40.5%** · Triggered D1 **59.5%** · D2 **0.0%** · D3 **0.0%**
- **Damage Category Split**: Direct Hits **83.7%** · Secondary (Splash/Shrapnel/Chain/Wisps) **12.5%** · DoT & Ground Zones **3.9%**
_Note: 10 pre-upgrade record(s) only stored `topProjectile` (so their shots/hits show as 0 and full stage damage is attributed to their top projectile)._

## Incoming Damage Breakdown (By Source / Hazard)

| Damage Source | Raw Incoming Dmg | Share |
| --- | ---: | ---: |
| `bullet_void_shard` | 1364 | 27.7% |
| `bullet_void_lance` | 1099 | 22.3% |
| `bullet_void_star` | 1042 | 21.2% |
| `boss_crystal_fang` | 784 | 15.9% |
| `flak_barrage` | 630 | 12.8% |

---
> **AI Tool Maintenance Note**: Whenever combat mechanics, enemies, loot economy, or progression rules change, check whether `scripts/playtest.ts`, `scripts/balance.ts`, and `PlaytestStageRecord` should be revised or extended to keep automated feedback accurate.
