import type { MusicTrackId } from './musicEngine';
import type { ProjectileArchetype } from './types';

/**
 * Canonical SFX sample keys supported by SoundEngine's optional sample-override layer.
 * Any key listed in `public/audio/manifest.json` under `"sfx"` overrides the procedural
 * WebAudio synthesis for that sound; unlisted or failed keys fall back seamlessly.
 */
export type SfxSampleKey =
  | `shot_${ProjectileArchetype}`
  | 'ui_latch'
  | 'hit'
  | 'crit_ping'
  | 'armor_break'
  | 'enemy_explode'
  | 'boss_explode'
  | 'player_hit'
  | 'evade'
  | 'shield_absorb'
  | 'shield_break'
  | 'loot_pickup'
  | 'loot_rare'
  | 'boss_horn'
  | 'flak_detonate'
  | 'coin_clink'
  | 'bazaar_open'
  | 'bazaar_restock'
  | 'warrant_stamp'
  | 'craft_orb_strike'
  | 'shard_pickup'
  | 'solar_seal_pickup';

export interface NormalizedSfxSampleSpec {
  urls: string[];
  gain: number;
  pitchJitter: number;
}

export interface NormalizedMusicSampleSpec {
  url: string;
  gain: number;
  loopStart?: number;
  loopEnd?: number;
}

export interface ParsedAudioManifest {
  sfx: Partial<Record<SfxSampleKey, NormalizedSfxSampleSpec>>;
  music: Partial<Record<MusicTrackId, NormalizedMusicSampleSpec>>;
}

export interface SfxPlaybackOverrides {
  gainScale?: number;
  pitchScale?: number;
}

const DEFAULT_SFX_GAIN = 0.85;
const DEFAULT_SFX_PITCH_JITTER = 0.06;
const DEFAULT_MUSIC_GAIN = 1.0;

/**
 * Resolves a manifest-relative audio path (e.g. `"sfx/hit.ogg"`) to a runtime URL
 * under `./audio/`, while allowing explicit relative/absolute URLs unchanged.
 */
export function resolveAudioAssetUrl(rawPath: string, baseDir = './audio/'): string {
  const trimmed = rawPath.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./')
  ) {
    return trimmed;
  }
  const normalizedBase = baseDir.endsWith('/') ? baseDir : `${baseDir}/`;
  return `${normalizedBase}${trimmed}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function parseSfxEntry(raw: unknown): NormalizedSfxSampleSpec | null {
  if (typeof raw === 'string') {
    const url = resolveAudioAssetUrl(raw);
    return url
      ? { urls: [url], gain: DEFAULT_SFX_GAIN, pitchJitter: DEFAULT_SFX_PITCH_JITTER }
      : null;
  }

  if (Array.isArray(raw)) {
    const urls = raw
      .filter((item): item is string => typeof item === 'string')
      .map((item) => resolveAudioAssetUrl(item))
      .filter(Boolean);
    return urls.length > 0
      ? { urls, gain: DEFAULT_SFX_GAIN, pitchJitter: DEFAULT_SFX_PITCH_JITTER }
      : null;
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    let urls: string[] = [];
    if (typeof obj.url === 'string') {
      const resolved = resolveAudioAssetUrl(obj.url);
      if (resolved) urls = [resolved];
    } else if (Array.isArray(obj.urls)) {
      urls = obj.urls
        .filter((item): item is string => typeof item === 'string')
        .map((item) => resolveAudioAssetUrl(item))
        .filter(Boolean);
    }
    if (urls.length === 0) return null;

    const gain =
      typeof obj.gain === 'number' && Number.isFinite(obj.gain)
        ? clamp(obj.gain, 0.05, 2.0)
        : DEFAULT_SFX_GAIN;
    const pitchJitter =
      typeof obj.pitchJitter === 'number' && Number.isFinite(obj.pitchJitter)
        ? clamp(obj.pitchJitter, 0, 0.35)
        : DEFAULT_SFX_PITCH_JITTER;
    return { urls, gain, pitchJitter };
  }

  return null;
}

function parseMusicEntry(raw: unknown): NormalizedMusicSampleSpec | null {
  if (typeof raw === 'string') {
    const url = resolveAudioAssetUrl(raw);
    return url ? { url, gain: DEFAULT_MUSIC_GAIN } : null;
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.url !== 'string') return null;
    const url = resolveAudioAssetUrl(obj.url);
    if (!url) return null;

    const gain =
      typeof obj.gain === 'number' && Number.isFinite(obj.gain)
        ? clamp(obj.gain, 0.05, 2.0)
        : DEFAULT_MUSIC_GAIN;
    const loopStart =
      typeof obj.loopStart === 'number' && Number.isFinite(obj.loopStart) && obj.loopStart >= 0
        ? obj.loopStart
        : undefined;
    const loopEnd =
      typeof obj.loopEnd === 'number' && Number.isFinite(obj.loopEnd) && obj.loopEnd > 0
        ? obj.loopEnd
        : undefined;
    return { url, gain, loopStart, loopEnd };
  }

  return null;
}

/**
 * Safely parses `public/audio/manifest.json`. Invalid or missing fields are ignored
 * so a malformed entry never breaks audio playback.
 */
export function parseAudioManifest(raw: unknown): ParsedAudioManifest {
  const result: ParsedAudioManifest = { sfx: {}, music: {} };
  if (!raw || typeof raw !== 'object') return result;

  const root = raw as Record<string, unknown>;
  if (root.sfx && typeof root.sfx === 'object' && !Array.isArray(root.sfx)) {
    for (const [key, entry] of Object.entries(root.sfx as Record<string, unknown>)) {
      const parsed = parseSfxEntry(entry);
      if (parsed) {
        result.sfx[key as SfxSampleKey] = parsed;
      }
    }
  }

  if (root.music && typeof root.music === 'object' && !Array.isArray(root.music)) {
    for (const [key, entry] of Object.entries(root.music as Record<string, unknown>)) {
      const parsed = parseMusicEntry(entry);
      if (parsed) {
        result.music[key as MusicTrackId] = parsed;
      }
    }
  }

  return result;
}

/**
 * Picks a variant index from `count` candidates while avoiding immediate repeats
 * whenever `count > 1`.
 */
export function pickVariantIndex(
  count: number,
  lastIndex: number | undefined,
  rng: () => number = Math.random
): number {
  if (count <= 1) return 0;
  let idx = Math.floor(rng() * count) % count;
  if (idx === lastIndex) {
    idx = (idx + 1 + Math.floor(rng() * (count - 1))) % count;
  }
  return idx;
}

/**
 * Runtime loader and cache for optional sampled SFX and music AudioBuffers.
 * Zero 404s when empty: only fetches audio URLs explicitly declared in `public/audio/manifest.json`.
 */
export class AudioSampleBank {
  private ctx: AudioContext | null = null;
  private manifestLoaded = false;
  private manifestLoading = false;
  private manifest: ParsedAudioManifest = { sfx: {}, music: {} };

  private sfxBuffers = new Map<SfxSampleKey, AudioBuffer[]>();
  private lastVariantByKey = new Map<SfxSampleKey, number>();

  private musicBuffers = new Map<MusicTrackId, AudioBuffer>();
  private musicInFlight = new Map<MusicTrackId, Promise<AudioBuffer | null>>();

  private onManifestReady?: (manifest: ParsedAudioManifest) => void;

  constructor(onManifestReady?: (manifest: ParsedAudioManifest) => void) {
    this.onManifestReady = onManifestReady;
  }

  public init(ctx: AudioContext): void {
    this.ctx = ctx;
    if (this.manifestLoaded || this.manifestLoading) return;
    if (typeof fetch !== 'function') return;

    this.manifestLoading = true;
    void this.fetchManifest(ctx);
  }

  private async fetchManifest(ctx: AudioContext): Promise<void> {
    try {
      const res = await fetch('./audio/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const json: unknown = await res.json();
      this.manifest = parseAudioManifest(json);
      this.manifestLoaded = true;
      this.onManifestReady?.(this.manifest);

      // Eagerly preload declared SFX buffers (usually small <50KB clips)
      const sfxEntries = Object.entries(this.manifest.sfx) as Array<
        [SfxSampleKey, NormalizedSfxSampleSpec]
      >;
      for (const [key, spec] of sfxEntries) {
        void this.preloadSfxKey(ctx, key, spec);
      }
    } catch {
      // Offline, missing manifest, or non-browser test environment — stay on procedural fallback
    } finally {
      this.manifestLoading = false;
    }
  }

  private async decodeUrl(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return await ctx.decodeAudioData(arr);
    } catch {
      return null;
    }
  }

  private async preloadSfxKey(
    ctx: AudioContext,
    key: SfxSampleKey,
    spec: NormalizedSfxSampleSpec
  ): Promise<void> {
    const decoded: AudioBuffer[] = [];
    for (const url of spec.urls) {
      const buf = await this.decodeUrl(ctx, url);
      if (buf) decoded.push(buf);
    }
    if (decoded.length > 0) {
      this.sfxBuffers.set(key, decoded);
    }
  }

  /**
   * Attempts to play a loaded SFX sample through `destination`.
   * Returns `true` if a sample played, or `false` so the caller falls back to procedural WebAudio.
   */
  public tryPlaySfx(
    key: SfxSampleKey,
    destination: AudioNode,
    overrides?: SfxPlaybackOverrides
  ): boolean {
    if (!this.ctx) return false;
    const buffers = this.sfxBuffers.get(key);
    if (!buffers || buffers.length === 0) return false;
    const spec = this.manifest.sfx[key];
    if (!spec) return false;

    const variantIdx = pickVariantIndex(buffers.length, this.lastVariantByKey.get(key));
    this.lastVariantByKey.set(key, variantIdx);
    const buffer = buffers[variantIdx];

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const jitter = spec.pitchJitter;
    const randomPitch = jitter > 0 ? 1 + (Math.random() * 2 - 1) * jitter : 1;
    const pitchScale = overrides?.pitchScale ?? 1;
    src.playbackRate.setValueAtTime(
      clamp(randomPitch * pitchScale, 0.5, 2.0),
      this.ctx.currentTime
    );

    const gainNode = this.ctx.createGain();
    const randomGain = 0.96 + Math.random() * 0.08;
    const gainScale = overrides?.gainScale ?? 1;
    gainNode.gain.setValueAtTime(
      clamp(spec.gain * gainScale * randomGain, 0.01, 2.0),
      this.ctx.currentTime
    );

    src.connect(gainNode);
    gainNode.connect(destination);
    src.start(this.ctx.currentTime);
    return true;
  }

  public getMusicSpec(track: MusicTrackId): NormalizedMusicSampleSpec | null {
    return this.manifest.music[track] ?? null;
  }

  public getCachedMusicBuffer(track: MusicTrackId): AudioBuffer | null {
    return this.musicBuffers.get(track) ?? null;
  }

  public async loadMusicBuffer(track: MusicTrackId): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    const cached = this.musicBuffers.get(track);
    if (cached) return cached;

    const existing = this.musicInFlight.get(track);
    if (existing) return existing;

    const spec = this.manifest.music[track];
    if (!spec) return null;

    const promise = this.decodeUrl(this.ctx, spec.url).then((buf) => {
      this.musicInFlight.delete(track);
      if (buf) {
        this.musicBuffers.set(track, buf);
      }
      return buf;
    });
    this.musicInFlight.set(track, promise);
    return promise;
  }
}
