# 0017 — Pulse Relay Rating Fix and Fork Ratings

## Metadata
- **Date**: `2026-12-22`
- **Game/Balance Version**: `1.18.2`
- **Status**: `Accepted`
- **Affected Files**: `src/game/balanceAnalyzer.ts`, `src/game/__tests__/payloadOverload.test.ts`

## Context & Observed Data
- 0016 noted that the Hangar rated forks at about 0.4× of comparable Standard builds, although they cleared stages about as fast. It read that as forks being underrated. That was wrong.
- **Forks were rated fairly.** For 30 random crates per frame, tuned by the build advisor, the median rating error was the same on all three frames (1.23–1.24× the simulated damage).
- **Some Standard builds were rated far too high**, up to 16× on bosses and 22× on crowds. The advisor climbs the rating, so it steered into them.
- **Cause: Pulse Relay on bouncing shots.** It first fires 0.55s after launch. The rating assumed any shot with a ricochet stays in the air for 82% of its lifetime. A round without pierce is gone at its first hit, after about 0.2s, so its payload rarely fires.

## Decision
- A bouncing round only counts pulses for the share that is still flying after contact. Without pierce that is the share that misses. With one pierce, 25% of contacting rounds are spent on a boss and 75% in a crowd. With two or more, none and 10%.
- Rating only. Damage, triggers and drops are unchanged, and no fork-specific bonus was added.

## Verification & Revisit Triggers

| Tuned builds, same crates | Standard | Wishbone | Trident |
|---|---|---|---|
| Rating ÷ simulated damage, before (boss / crowd) | 1.54 / 2.03 | 1.25 / 1.26 | 1.25 / 1.24 |
| Rating ÷ simulated damage, after (boss / crowd) | 1.20 / 1.25 | 1.18 / 1.17 | 1.30 / 1.21 |
| Rating relative to Standard, after | 1.00 | 0.76 | 0.59 |
| Simulated damage relative to Standard, after | 1.00 | 0.78 | 0.57 |

- Boss and crowd figures over 2.5× too high on Standard: 15 → 4 of 60.
- Across 35 single-carrier Pulse Relay chains the average error fell from 1.29 / 1.46 to 1.10 / 1.11.
- **Forks do deal less damage.** They still clear stages about as fast (0016) because enemies arrive at a fixed pace, so spare damage is wasted.
- **Known gaps**: the simulator is kinder than live play. In live boss fights the rating still reads about 2.6× high for the strongest Standard builds and 1.8–2.0× for forks. The win-rate table in 0016 was measured before this fix; only bouncing Pulse Relay builds move.
- **D-35 casual wall, measured but not changed.** Casual pilots cleared 9 of 36 attempts and reached the final wave in 12. Replacing the guest Weavers with Skitters: 8 of 21 cleared, 16 reached it. Replacing both guest types with Imps and Skitters: 11 of 21 cleared, 14 reached it. Weavers deal about a third of all damage taken there.
- **Revisit** when Pulse Relay timing, ricochet or pierce rules change.
