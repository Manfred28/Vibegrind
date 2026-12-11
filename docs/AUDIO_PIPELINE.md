# Winghound Audio Sample Override Pipeline

Winghound ships with a zero-dependency procedural WebAudio synthesizer (`src/game/audio.ts` and `src/game/musicEngine.ts`) as its baseline fallback. You can incrementally replace any sound effect or music track with real **CC0 / Royalty-Free** `.ogg` or `.mp3` files without touching code.

## How It Works

1. Drop audio files into `public/audio/sfx/` or `public/audio/music/`.
2. Register them in `public/audio/manifest.json`.
3. On first user interaction (`SoundEngine.unlock()`), Winghound loads `public/audio/manifest.json`:
   - **Zero 404s**: Only paths explicitly listed in `manifest.json` are fetched.
   - **Automatic Fallback**: Any unlisted sound or track (or any file that fails to load) transparently uses the procedural WebAudio engine.
   - **Natural Variation**: Sampled SFX automatically apply subtle pitch/gain jitter (`±6%` pitch by default) and cycle randomly across multi-variant arrays without immediate repeats.
   - **Crossfading Music**: Sampled music tracks loop cleanly and crossfade (`~0.35s`) when switching biomes, pausing the procedural synth scheduler while active.

---

## `public/audio/manifest.json` Format

```json
{
  "sfx": {
    "shot_rivet": "sfx/shot_rivet.ogg",
    "hit": ["sfx/hit_1.ogg", "sfx/hit_2.ogg", "sfx/hit_3.ogg"],
    "enemy_explode": {
      "url": "sfx/explode.ogg",
      "gain": 0.9,
      "pitchJitter": 0.08
    }
  },
  "music": {
    "menu": "music/menu_waltz.ogg",
    "act1": {
      "url": "music/act1_dogfight.ogg",
      "gain": 0.85
    }
  }
}
```

---

## Supported Keys

### Priority 1 — High-Frequency Combat SFX (Biggest Perceived Impact)

| Key | Used For |
| :--- | :--- |
| `shot_rivet`, `shot_flak`, `shot_flare`, `shot_arc`, `shot_boomerang`, `shot_mine`, `shot_vortex`, `shot_slag`, `shot_wisp`, `shot_harpoon`, `shot_bola`, `shot_ray`, `shot_orbit`, `shot_siren`, `shot_chaff` | Player weapon shots by `ProjectileArchetype` |
| `hit` | Standard projectile hit tick |
| `crit_ping` | Critical strike metallic ping |
| `armor_break` | Armor shred / fracture crack |
| `enemy_explode` | Regular enemy death burst |
| `boss_explode` | Boss defeat explosion |
| `player_hit` | Barnaby hull damage impact |
| `shield_absorb` | Energy shield hit absorption |
| `shield_break` | Energy shield depletion shatter |
| `evade` | Evasion whoosh |
| `flak_detonate` | Flak / AoE blast detonation |

### Priority 2 — UI, Loot & Economy SFX

| Key | Used For |
| :--- | :--- |
| `ui_latch` | Button / slot latch click |
| `loot_pickup` | Standard gear / module pickup |
| `loot_rare` | Ace / Sky Warden / Weapon chase pickup |
| `coin_clink` | Brass Scrip purchase / coin sound |
| `bazaar_open` | Gilded Baron Bazaar arrival chime |
| `bazaar_restock` | Bazaar restock bell |
| `craft_orb_strike` | Forge workbench anvil strike |
| `warrant_stamp` | Bounty warrant wax stamp |
| `shard_pickup` | Final Maw Abyssal Shard pickup |
| `solar_seal_pickup` | Eternal Light Solar Seal pickup |
| `boss_horn` | Boss encounter arrival horn |

### Music Tracks (`MusicTrackId`)

| Key | Used For |
| :--- | :--- |
| `menu` | Title screen & Campaign Map |
| `act1` | Act 1 — Twilight Airspace |
| `act2` | Act 2 — Cinder Caverns |
| `act3` | Act 3 — The Molten Core |
| `act4` | Act 4 — The Ashen Sanctum |
| `endless_dark` | The Endless Dark & Final Maw |
| `eternal_light` | The Eternal Light Spire |
| `boss` | Marquee Boss encounters |
| `bazaar` | Gilded Baron Bazaar |

---

## Free Zero-Cost CC0 Sources & Encoding Tips

- **SFX**: [OpenGameArt.org](https://opengameart.org) (filter License = `CC0`), [Kenney.nl Audio](https://kenney.nl/assets/category:Audio) (100% CC0), [Freesound.org](https://freesound.org) (CC0 filter), Sonniss GDC Free Audio Bundles.
- **Music**: [FreePD.com](https://freepd.com) (100% CC0 public domain), OpenGameArt (`CC0` or `CC-BY` with attribution in a `CREDITS.md`).
- **Format & Size**: Prefer `.mp3` (universal across Chrome, Firefox, and Safari) or `.ogg` at `96–128 kbps` (mono for SFX, stereo for music). Trim leading silence from SFX so shots feel snappy:

```bash
# Convert a folder of WAV SFX to trimmed mono MP3
ffmpeg -i input.wav -af "silenceremove=start_periods=1:start_threshold=-50dB" -ac 1 -b:a 96k output.mp3
```
