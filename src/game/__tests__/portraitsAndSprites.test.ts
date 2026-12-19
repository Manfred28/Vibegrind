import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  RADIO_SPEAKERS,
  RadioSpeakerId,
  resolveRadioPortraitMood,
  resolveSpeakerPortraitUrl,
} from '../radioChatter';
import {
  findHorizontalSpriteSegments,
  getCombatSpriteAnimationManifestSummary,
} from '../sprites';

describe('Radio portraits & reactive expressions', () => {
  it('assigns every radio speaker a painted portrait file on disk or an SVG insignia crest', () => {
    const speakerIds = Object.keys(RADIO_SPEAKERS) as RadioSpeakerId[];
    expect(speakerIds.length).toBe(14);

    for (const id of speakerIds) {
      const profile = RADIO_SPEAKERS[id];
      if (!profile.portraitUrl) {
        // Faction issuers and Rook ship with crests until painted art exists (workshop D3.1).
        expect(profile.crestId, `Speaker ${id} needs a portrait or a crest`).toBeTruthy();
        continue;
      }
      expect(profile.portraitUrl).not.toMatch(/\/boss_/);
      expect(profile.portraitUrl).toMatch(/(portrait_|barnaby_pilot_portrait)/);

      const relPath = profile.portraitUrl.replace(/^\.\//, '');
      const fullPath = resolve(process.cwd(), relPath);
      expect(existsSync(fullPath), `Missing portrait file for ${id}: ${relPath}`).toBe(
        true
      );

      if (profile.expressionPortraits) {
        for (const [mood, url] of Object.entries(profile.expressionPortraits)) {
          if (!url) continue;
          const exprPath = resolve(process.cwd(), url.replace(/^\.\//, ''));
          expect(
            existsSync(exprPath),
            `Missing expression portrait for ${id}/${mood}: ${url}`
          ).toBe(true);
        }
      }
    }
  });

  it('gives the three faction issuers and Rook crest portraits', () => {
    expect(RADIO_SPEAKERS.odile_fairweather.crestId).toBe('post');
    expect(RADIO_SPEAKERS.aldous_thrimble.crestId).toBe('underwriters');
    expect(RADIO_SPEAKERS.vellum_pike.crestId).toBe('treasury');
    expect(RADIO_SPEAKERS.rook_calloway.crestId).toBe('rook');
    expect(resolveSpeakerPortraitUrl('rook_calloway', 'smug')).toBeUndefined();
  });

  it('resolves Barnaby expression variants and falls back cleanly for single-portrait speakers', () => {
    expect(resolveSpeakerPortraitUrl('barnaby', 'proud')).toContain(
      'hangar_barnaby_proud_grin'
    );
    expect(resolveSpeakerPortraitUrl('barnaby', 'alert')).toContain(
      'hangar_barnaby_forge_goggles'
    );
    expect(resolveSpeakerPortraitUrl('barnaby', 'neutral')).toBe(
      RADIO_SPEAKERS.barnaby.portraitUrl
    );
    expect(resolveSpeakerPortraitUrl('solarius', 'fierce')).toBe(
      RADIO_SPEAKERS.solarius.portraitUrl
    );
  });

  it('derives appropriate reactive portrait moods from transmission context and speaker voice', () => {
    expect(
      resolveRadioPortraitMood('drop_chase_1', 'drop', {
        speaker: 'barnaby',
        text: 'Now that is a shiny hull plate!',
      })
    ).toBe('proud');

    expect(
      resolveRadioPortraitMood('boss_phase_boss_solarius_light_2', 'event', {
        speaker: 'solarius',
        text: 'Kneel before the choir!',
      })
    ).toBe('fierce');

    expect(
      resolveRadioPortraitMood('boss_phase_boss_zeppelin_2', 'event', {
        speaker: 'barnaby',
        text: 'Watch out, his prow vents are glowing!',
      })
    ).toBe('alert');

    expect(
      resolveRadioPortraitMood('bazaar_intro', 'event', {
        speaker: 'gilded_baron',
        text: 'Step right up, hound!',
      })
    ).toBe('smug');

    expect(
      resolveRadioPortraitMood('custom', 'story', {
        speaker: 'barnaby',
        text: 'Hold steady.',
        mood: 'fierce',
      })
    ).toBe('fierce');
  });
});

describe('Horizontal sprite sheet segment finder', () => {
  it('slices variable-width 3-frame sheets (e.g. wide center wings) without clipping', () => {
    // 300px wide sheet: Frame 0 = 10..69 (60px), Frame 1 = 90..219 (130px wide!), Frame 2 = 235..289 (55px)
    const cols = new Array<number>(300).fill(0);
    for (let x = 10; x <= 69; x += 1) cols[x] = 40;
    for (let x = 90; x <= 219; x += 1) cols[x] = 65;
    for (let x = 235; x <= 289; x += 1) cols[x] = 42;

    const segs = findHorizontalSpriteSegments(cols, 3);
    expect(segs).toEqual([
      { startX: 10, endX: 69 },
      { startX: 90, endX: 219 },
      { startX: 235, endX: 289 },
    ]);
  });

  it('bridges small detached muzzle-spark gaps inside a pose while keeping frames separate', () => {
    const cols = new Array<number>(300).fill(0);
    for (let x = 10; x <= 70; x += 1) cols[x] = 40;
    for (let x = 110; x <= 170; x += 1) cols[x] = 40;
    // Frame 2 with a 3px detached spark gap at 251..253
    for (let x = 210; x <= 250; x += 1) cols[x] = 45;
    for (let x = 254; x <= 265; x += 1) cols[x] = 12;

    const segs = findHorizontalSpriteSegments(cols, 3, 5);
    expect(segs).toEqual([
      { startX: 10, endX: 70 },
      { startX: 110, endX: 170 },
      { startX: 210, endX: 265 },
    ]);
  });
});

describe('Combat sprite animation coverage (100% roster)', () => {
  it('animates 100% of all 40 combat units with 15 hand-painted 3-frame sheets on disk and 25 articulated 3-frame units', () => {
    const summary = getCombatSpriteAnimationManifestSummary();
    // 40th unit: Rook Calloway's Sable Lurcher (`boss_rook`, Phase 5) reuses the rival's articulated sprite.
    expect(summary.totalCombatUnits).toBe(40);
    expect(summary.animatedUnits).toBe(40);
    expect(summary.staticUnits).toEqual([]);
    expect(summary.handPaintedSheetUnits.length).toBe(15);
    expect(summary.articulatedOnlyUnits.length).toBe(25);

    const sheetKeys = summary.handPaintedSheetUnits.map((u) => u.key);
    expect(sheetKeys).toEqual(
      expect.arrayContaining([
        'player_barnaby',
        'tabby_scout',
        'treasure_cat',
        'boss_zeppelin',
        'boss_arachne',
        'boss_ignis',
        'boss_purrdition',
        'boss_nyx_awakened',
        'boss_vault_king',
        'boss_maw_leviathan',
        'boss_maw_awakened',
        'boss_maw_frenzy',
        'boss_solarius_light',
        'boss_solarius_choir',
        'boss_solarius_zenith',
      ])
    );

    for (const { key, sheetSrc } of summary.handPaintedSheetUnits) {
      const relPath = sheetSrc.replace(/^\.\//, '');
      const fullPath = resolve(process.cwd(), relPath);
      expect(existsSync(fullPath), `Missing sprite sheet for ${key}: ${relPath}`).toBe(
        true
      );
    }
  });
});
