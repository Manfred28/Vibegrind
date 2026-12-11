import { describe, expect, it } from 'vitest';
import {
  parseAudioManifest,
  pickVariantIndex,
  resolveAudioAssetUrl,
} from '../audioSamples';

describe('audioSamples manifest & helpers', () => {
  it('resolves manifest-relative paths under ./audio/ and preserves explicit URLs', () => {
    expect(resolveAudioAssetUrl('sfx/shot_rivet.ogg')).toBe('./audio/sfx/shot_rivet.ogg');
    expect(resolveAudioAssetUrl('music/act1.mp3')).toBe('./audio/music/act1.mp3');
    expect(resolveAudioAssetUrl('./custom/hit.ogg')).toBe('./custom/hit.ogg');
    expect(resolveAudioAssetUrl('/audio/hit.ogg')).toBe('/audio/hit.ogg');
    expect(resolveAudioAssetUrl('https://cdn.example.com/hit.ogg')).toBe(
      'https://cdn.example.com/hit.ogg'
    );
    expect(resolveAudioAssetUrl('   ')).toBe('');
  });

  it('parses string, array, and object SFX & music manifest entries with clamping', () => {
    const parsed = parseAudioManifest({
      sfx: {
        shot_rivet: 'sfx/rivet.ogg',
        hit: ['sfx/hit_1.ogg', 'sfx/hit_2.ogg'],
        enemy_explode: {
          url: 'sfx/boom.mp3',
          gain: 5.0,
          pitchJitter: 0.9,
        },
        bad_entry: { gain: 0.5 },
      },
      music: {
        menu: 'music/menu.mp3',
        boss: {
          url: 'music/boss.ogg',
          gain: 0.75,
          loopStart: 1.5,
          loopEnd: 42.0,
        },
      },
    });

    expect(parsed.sfx.shot_rivet).toEqual({
      urls: ['./audio/sfx/rivet.ogg'],
      gain: 0.85,
      pitchJitter: 0.06,
    });
    expect(parsed.sfx.hit?.urls).toEqual([
      './audio/sfx/hit_1.ogg',
      './audio/sfx/hit_2.ogg',
    ]);
    expect(parsed.sfx.enemy_explode).toEqual({
      urls: ['./audio/sfx/boom.mp3'],
      gain: 2.0,
      pitchJitter: 0.35,
    });
    expect((parsed.sfx as Record<string, unknown>).bad_entry).toBeUndefined();

    expect(parsed.music.menu).toEqual({
      url: './audio/music/menu.mp3',
      gain: 1.0,
    });
    expect(parsed.music.boss).toEqual({
      url: './audio/music/boss.ogg',
      gain: 0.75,
      loopStart: 1.5,
      loopEnd: 42.0,
    });
  });

  it('returns an empty manifest safely on null or malformed input', () => {
    expect(parseAudioManifest(null)).toEqual({ sfx: {}, music: {} });
    expect(parseAudioManifest('invalid')).toEqual({ sfx: {}, music: {} });
    expect(parseAudioManifest({ sfx: [], music: 123 })).toEqual({ sfx: {}, music: {} });
  });

  it('avoids immediate repeats when picking from multi-variant SFX arrays', () => {
    expect(pickVariantIndex(1, 0, () => 0)).toBe(0);
    // rng=0 would collide with lastIndex=0; should advance to another valid index
    const next = pickVariantIndex(3, 0, () => 0);
    expect(next).not.toBe(0);
    expect(next).toBeGreaterThanOrEqual(0);
    expect(next).toBeLessThan(3);
  });
});
