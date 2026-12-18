# Brief 04: New-Player Readability & UI Clarity Pass

## Goal

Make Winghound readable for a first-time player, both **in combat** (where is Barnaby, what's dangerous) and **in the Hangar** (what does my build do), without dumbing down the theorycrafting. Reveal depth gradually, explain jargon where it appears, and replace stat soup with plain-language summaries.

## Why (from a walkthrough at 1440×900: fresh save plus "Jump Act 3")

What already works:
- Title screen and the Act 1 campaign map are clean and inviting.
- The launch briefing card reads well.
- The Defense tab's "How Synergies Work" banner and the "~59% block / ~19% dodge" translations are good models to copy.

Problems found:

1. **The combat background hurts readability.**
   - The painted Act backdrop (`atlas.backgrounds[biome.id]`, drawn in `src/game/rendering/arenaRenderer.ts:44-85` with a 0.38–0.42 scrim) is the same high-detail art as the campaign map.
   - It contains **painted biplanes, airships and towers that look like gameplay units**.
   - In one screenshot Barnaby was almost invisible against a tower and painted planes.
   - This goes against `DESIGN_BIBLE.md` §2.3 ("Sky Arena 60%: calm, low-contrast, never competes").
2. **Too many combat overlays at once.** The "FLIGHT BRIEFING 2/3" banner (top centre), radio chatter (bottom right), HUD (top left) and weapon strip (bottom left) all overlap the arena. The briefing persisted for 20+ seconds of fighting.
3. **Hangar jargon without explanations.** The detail header and sockets show, with no explanation:
   - `Act 3 Tier S · Dominant`
   - `Breech · Fires Left → Right`
   - socket badges like `4T1` / `5T1`
   - `L25`, `Brass`/`Std` chips
   - `2.68× Payload` / `1.11× Payload`
   - `iLvl`
   - The HUD weapon strip abbreviates to `RVT`, `KIL→`, `ARC T1`.
4. **The chain's behaviour is never stated in words.** "Double Shot → Rivet Bolt → On Hit → Heavy Shot → Arc Spark" is the core of the game, but nothing on screen says "Fires 2 Rivet Bolts; on hit, each launches a Heavy Arc Spark (+72% dmg)".
5. **Repeated, low-value information.** The weapon multipliers (`1.46× Dmg · 1.19× Fire Rate · 1.25× Shot Spd`) appear **three times**: the top-right strip, the shelf card and the detail header. Meanwhile a large "Hover or tap any barrel socket…" empty panel takes prime space.
6. **Everything is visible from minute one.** Filter tabs for Multicasts and Triggers, defense pillars and so on appear before the player owns any of them.

## Plan (in priority order)

1. **Calm the combat background.**
   - Make combat backdrops clearly calmer than map art: blur (a cached pre-blurred canvas, not a per-frame filter), desaturate, and raise the scrim; or commission dedicated combat backgrounds with no plane or airship shapes.
   - Give Barnaby a readability aid: a subtle dark under-glow or outline ring behind the sprite.
   - Check it holds across all biomes, including Endless Dark, Maw and Eternal Light.
2. **Discipline combat overlays.**
   - Flight briefings and tutorials should pause or slow the game, or show only during calm windows (between waves), and auto-dismiss on progress.
   - Radio chatter should queue behind briefings, never on top of them.
   - Fade HUD panels when danger is underneath (this pairs with Brief 01's HUD safe zones).
3. **Add a plain-language chain readout** under the barrel in `src/components/hangar/OrdnanceChainBench.tsx`: one or two sentences generated from the compiled chain (`src/game/chainCompiler.ts` already knows the structure). Examples:
   - "Fires **2× Rivet Bolt**. **On hit** → launches **Arc Spark** (+72% from Heavy Shot)."
   - Flag unused slots in words: "Slot 5 does nothing: Triggers need a projectile after them."
4. **Add a glossary and tooltips for every term.**
   - Use one shared `<Term id="ilvl">` component with a short definition, used everywhere a term appears (Hangar, HUD, crates, Forge).
   - Explain socket badges (`4T1` = slot 4, trigger depth 1?). Rename them if the explanation needs more than 5 words.
   - Spell out abbreviations on the HUD strip on hover, or use icons only.
5. **De-duplicate and reclaim space.**
   - Show weapon multipliers once, in the detail header.
   - Collapse the empty hint panel into an inline hint until something is selected.
6. **Reveal systems gradually.**
   - Hide filter tabs, crate categories and Forge/Defense sections until the player owns at least one relevant item, or reaches the unlock stage.
   - Introduce each with a one-time spotlight using the existing `SpotlightTutorialOverlay.tsx` and `tutorialTriggers.ts`.
   - **"Explain my build" button.** Shows the chain readout, the defense summary and one suggestion. Reuse `farmingAdvisor.ts` and the build-adjustment nudges shipped in v1.16.0.

## Tips

- **Use the dev tools for realistic states.** Settings → Dev & Sandbox → "Jump Act 3" loads a calibrated mid-game kit, and "Grant Experimental/Mythic Kit" fills crates. A fresh save alone hides most of the complexity.
- **Screenshot automation works.** Playwright plus `npx vite --port=3000` lets you capture title → map → hangar → combat. Flow:
  1. Click "Start Campaign".
  2. Click "Start" on 1-1.
  3. Click "Launch Sortie".

  On phones, use `button:visible`, because the portrait map duplicates buttons.
- **Keep the art direction.** Stay inside the 1930s brass, ink and gouache style (`DESIGN_BIBLE.md` §2). Clarity comes from hierarchy and words, not a flat modern restyle.
- **Settings and persistence.** Any new toggle goes through `useSettings()` (`src/contexts/SettingsContext.tsx`), with keys in `src/game/persistence/storageKeys.ts`.
- **Refactor synergy (Brief 05, R9).** A shared `<ModalShell>`/`useEscapeKey` and splitting `HangarModal.tsx` (77 props) make this work much easier. Consider doing that first, or with the first UI PR.
- **Respect the dev/player split** from `DESIGN_BIBLE.md` §3.4. Technical numbers stay behind "Dev Extra Hover Info". Player-facing text stays plain.

## Done when

- In combat, Barnaby and enemy bullets are clearly the most readable things on screen in every biome, with no painted plane shapes behind the action.
- Briefings no longer overlap active combat.
- Every Hangar jargon term has a tooltip or a plain name.
- A chain readout sentence appears for every weapon.
- Duplicate stat strips are removed.
- Late-game sections stay hidden until relevant.
- Before/after screenshots are attached to each PR.
