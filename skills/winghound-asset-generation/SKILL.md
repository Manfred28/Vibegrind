---
name: winghound-asset-generation
description: Portable art-direction and image-generation skill for Winghound sprites, bosses, portraits, key art, and arena backdrops. Designed to be consumed by both coding agents and Google AI Studio (self-contained style anchor, canonical reference files, vehicle vs. creature perspective rules, and clean chroma-key/alpha edge guardrails). Use whenever generating or regenerating any visual asset for Winghound.
---

# Winghound Asset Generation Skill (Agent & AI Studio Portable)

Use this skill whenever generating, regenerating, or editing any visual asset for *Winghound*. Section 1 is intentionally self-contained so it can be pasted directly into **Google AI Studio** as System Instructions or a prompt prefix alongside reference images.

---

## 1. AI Studio Copy-Paste Style Anchor

```text
STYLE BIBLE — WINGHOUND (1930s Vintage Aviation Ink & Gouache)
- Medium: Hand-inked 1930s vintage aviation comic illustration with crisp dark-ink outlines and warm painterly watercolor/gouache shading.
- Palette: Warm antique brass (#D4A048), weathered leather brown, crimson lacquer, ivory parchment (#F4EFE6), deep twilight navy (#0B111E), accented by biome-specific lighting (amethyst cavern, volcanic magma, crimson sanctum, obsidian/gold void, stained-glass dawn).
- Craft: Tactile riveted metal, stitched leather, expressive hand-drawn fur and feathers. No glossy 3D plastic renders, no sterile vector flatness, no generic neon purple AI gradients, no text or watermarks.
- Character Lock (Barnaby): Always the exact same scruffy rusty-brown wirehaired terrier with short folded scruffy ears, warm expressive eyes, weathered brown leather bomber jacket over a grease-stained blue shirt, cream silk aviator scarf, and antique brass pilot goggles. NEVER render Barnaby as a smooth-coated beagle, hound, or different breed.
```

---

## 2. Canonical Reference Images (Always Attach When Available)

When generating in Google AI Studio or via `generate_image`, **attach 1–2 canonical references** so breed, line weight, and shading never drift:

| Subject / Category | Canonical Reference File(s) in `src/assets/images/` |
| :--- | :--- |
| **Barnaby (Character / Portraits)** | `barnaby_pilot_portrait_v2_1797019761337.jpg`, `hangar_barnaby_proud_grin_1796911249065.jpg`, `hangar_barnaby_forge_goggles_1796911246364.jpg` |
| **Barnaby (Combat Biplane)** | `dog_barnaby_player_1795831769523.jpg` (top-down player silhouette) |
| **Title / Key Art Style** | `winghound_title_keyart_1795805156202.jpg` |
| **Boss Scale & Eclipse Craft** | `boss_nyx_awakened_v2_1796911239877.jpg`, `t2_boss_zeppelin_v2_1796911243067.jpg` |
| **Hangar / Workshop Mood** | `hangar_workshop_backdrop_1796735331921.jpg` |

---

## 3. Perspective & Orientation Rules (Vehicles vs. Creatures)

Vertical shmups do **not** require every enemy to be strictly upside-down—forcing organic characters upside-down often harms readability and expression. Instead, follow a **deliberate per-class perspective rule** so units read cohesively on the same 2D canvas:

1. **Player Aircraft (`player_barnaby`)**:
   - Strict top-down overhead view facing **UP (12 o'clock)**.
   - Note on top-down pilot anatomy: when goggles are pushed up on the forehead, they sit behind/below the eyes toward the tail—verify foreshortening carefully so the face reads cleanly at gameplay scale (`~64–96px`).
2. **Enemy Vehicles, Ships & Airships** (e.g., zeppelins, bombers, mechanical flyers):
   - Clean overhead top-down view facing **DOWN (6 o'clock)** toward the player, showing wingspan, hull silhouette, and weapon hardpoints clearly.
3. **Organic Enemies & Marquee Bosses** (e.g., feline pilots, spider-cats, magma beasts, seraphs, eldritch maws):
   - **High-angle overhead 3/4 forward-facing** (angled downward toward the player) is preferred over strictly upside-down—this preserves recognizable feline ears, eyes, muzzle, and boss personality while still feeling grounded on a vertical scrolling arena.
   - **Avoid**: Flat 90° side-profiles, clipped head-only portrait busts pasted onto symmetrical hulls, or extreme foreshortening that hides the silhouette at combat scale.
4. **Portraits (Radio / Hangar / End Screen)**:
   - 3/4 bust framing with consistent vintage cream border frame (for radio portraits) and dramatic biome/twilight sky backdrop.

---

## 4. Chroma-Key & Alpha Edge Guardrails

Currently `src/game/sprites.ts` extracts combat sprites at runtime from `#00FF00` backgrounds via `chromaKeyToTrimmedCanvas`. JPEG compression on neon green destroys fine bright edges. Follow these rules for every sprite:

- **Prefer native transparent PNG/WebP** whenever the tool or post-process pipeline supports true alpha.
- **When generating on `#00FF00` chroma-key green**:
  - Request a **flat, uniform, unlit `#00FF00` background** with **zero cast shadow, zero green rim-light, and zero ambient glow** bleeding onto the background.
  - Require a **bold, closed dark-ink outer contour** around the entire silhouette.
  - **Keep whiskers, antennae, and thin strands INSIDE the dark-inked body/wing silhouette** (or thick and ink-outlined)—never float delicate 1px white whiskers directly over `#00FF00`, because JPEG ringing will either eat them or leave neon green halos.
  - **No green accents on the unit itself** (avoid emerald/lime armor, eyes, or magic glow on `#00FF00` sprites; use amber, brass, crimson, violet, cyan-blue, or ivory instead—or use a magenta/alpha export pipeline for green-themed units).
- **Centering & Padding**: Keep the entire subject comfortably inside the frame with ~10–15% margin on all sides so wings, tails, or scarves are never cropped by the canvas edge.

---

## 5. Prompt Templates (Ready for AI Studio or Agent)

### A. Combat Enemy / Boss Sprite
> Hand-inked 1930s vintage aviation comic game sprite of **[SUBJECT & BREED/ROLE]**. **[PERSPECTIVE: strict top-down overhead facing straight down / high-angle overhead 3/4 facing downward toward viewer]**, full silhouette centered with 15% margin on all sides. Crisp bold dark-ink outer contour enclosing the entire figure (keep whiskers and fine details bold and tucked inside the silhouette, no wispy floating white hairs). Warm painterly gouache shading in **[BIOME PALETTE]**. Isolated on a completely flat, solid, unlit `#00FF00` chroma-key green background with zero drop shadow, zero glow, and zero green rim lighting. No text, no border, no watermark.

### B. Character Radio Portrait
> Hand-inked 1930s vintage aviation comic bust portrait of **[CHARACTER]** matching the exact breed, face, and outfit in the attached reference image(s). Three-quarters pose, expressive character-appropriate expression, wearing **[OUTFIT/GEAR]**. Moody painted **[BIOME/SKY]** backdrop behind them. Crisp dark ink outlines, warm painterly watercolor/gouache shading, subtle vintage cream border frame. No text, no watermark.

### C. Arena Backdrop / Map Art
> Painterly 1930s vintage illustration of **[BIOME ARENA FROM HIGH OVERHEAD]**. Low-contrast atmospheric midtones and deep shadows so bright player and enemy projectiles remain 100% readable on top. Full-bleed edge-to-edge composition with zero borders, zero frames, and zero UI elements. No text, no watermark.

---

## 6. Post-Generation Visual Verification Checklist

Before committing any generated asset into `src/assets/images/`:
1. **Inspect visually** (open the image directly): check for extra limbs, melted details, unintended text, or clipped edges.
2. **Side-by-side continuity check**: compare against the canonical reference in §2 for breed, livery color, and ink/gouache line weight.
3. **Edge check (sprites)**: verify no green spill, no floating thin white whiskers over `#00FF00`, and clean silhouette readability when scaled down to combat size (`64–128px`).
4. **Update `skills/winghound-craft-audit/SKILL.md` §2** if the asset resolves an open craft item.
