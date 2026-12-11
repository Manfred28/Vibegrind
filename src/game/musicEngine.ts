/**
 * Zero-dependency WebAudio procedural 1930s aviation & biome soundtrack engine.
 * Synthesizes warm vintage brass, plucked upright bass, brushed snare/percussion,
 * crystalline cavern chimes, volcanic forge anvils, gothic cathedral organ, and
 * antique gramophone parlor swing using a crisp lookahead scheduler.
 */

export type MusicTrackId =
  | 'menu'
  | 'act1'
  | 'act2'
  | 'act3'
  | 'act4'
  | 'endless_dark'
  | 'eternal_light'
  | 'boss'
  | 'bazaar';

interface TrackPattern {
  bpm: number;
  stepsPerBar: number; // 16th-note grid (16 or 12 for waltz)
  totalSteps: number; // 32 or 24 steps per loop
  bass: ReadonlyArray<number | null>; // MIDI note numbers
  lead: ReadonlyArray<number | null>;
  chord: ReadonlyArray<ReadonlyArray<number> | null>;
  kick: ReadonlyArray<number>; // 0..1 velocity
  snare: ReadonlyArray<number>;
  hat: ReadonlyArray<number>;
  leadVoice: 'brass' | 'chime' | 'anvil_brass' | 'organ' | 'parlor';
  chordVoice: 'warm_pad' | 'organ' | 'stabs' | 'parlor';
  bassVoice: 'upright' | 'sub_brass';
  gainScale: number;
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 1930s Aviation & 4-Act Biome Procedural Scores
const TRACK_PATTERNS: Record<MusicTrackId, TrackPattern> = {
  // Warm twilight airship waltz (3/4 feel on 24-step 8th-note loop)
  menu: {
    bpm: 102,
    stepsPerBar: 6,
    totalSteps: 24,
    bass: [
      50, null, null, 57, null, null,
      46, null, null, 53, null, null,
      48, null, null, 55, null, null,
      45, null, null, 52, null, null,
    ],
    lead: [
      69, null, 74, 73, null, 69,
      70, null, 69, 65, null, null,
      67, null, 72, 70, null, 67,
      69, null, 64, 67, null, null,
    ],
    chord: [
      null, [62, 65, 69], null, null, [62, 65, 69], null,
      null, [58, 62, 65], null, null, [58, 62, 65], null,
      null, [60, 64, 67], null, null, [60, 64, 67], null,
      null, [57, 61, 64], null, null, [57, 61, 64], null,
    ],
    kick: [0.4, 0, 0, 0, 0, 0, 0.35, 0, 0, 0, 0, 0, 0.4, 0, 0, 0, 0, 0, 0.35, 0, 0, 0, 0, 0],
    snare: [0, 0, 0.25, 0, 0.2, 0, 0, 0, 0.25, 0, 0.2, 0, 0, 0, 0.25, 0, 0.2, 0, 0, 0, 0.25, 0, 0.2, 0],
    hat: [0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15],
    leadVoice: 'brass',
    chordVoice: 'warm_pad',
    bassVoice: 'upright',
    gainScale: 0.72,
  },

  // Act 1 Sky Armada: Heroic 1930s golden-age brass dogfight march (D Dorian / F Major adventure)
  act1: {
    bpm: 118,
    stepsPerBar: 16,
    totalSteps: 32,
    bass: [
      50, null, 57, null, 50, null, 55, null,
      53, null, 60, null, 53, null, 57, null,
      46, null, 53, null, 48, null, 55, null,
      50, null, 57, null, 45, null, 52, null,
    ],
    lead: [
      69, null, 74, null, 72, 74, 77, null,
      76, null, 72, null, 69, null, null, null,
      70, null, 74, null, 72, null, 67, null,
      69, null, 67, 65, 64, null, null, null,
    ],
    chord: [
      [62, 65, 69], null, null, null, [62, 65, 69], null, null, null,
      [60, 65, 69], null, null, null, [60, 65, 69], null, null, null,
      [58, 62, 65], null, null, null, [60, 64, 67], null, null, null,
      [62, 65, 69], null, null, null, [57, 61, 64], null, null, null,
    ],
    kick: [
      0.85, 0, 0, 0, 0.65, 0, 0, 0, 0.85, 0, 0, 0, 0.65, 0, 0.35, 0,
      0.85, 0, 0, 0, 0.65, 0, 0, 0, 0.85, 0, 0, 0, 0.7, 0, 0.45, 0,
    ],
    snare: [
      0, 0, 0.55, 0, 0, 0, 0.55, 0, 0, 0, 0.55, 0, 0, 0, 0.6, 0.3,
      0, 0, 0.55, 0, 0, 0, 0.55, 0, 0, 0, 0.55, 0, 0, 0.35, 0.65, 0,
    ],
    hat: [
      0.3, 0.15, 0.35, 0.18, 0.3, 0.15, 0.35, 0.18,
      0.3, 0.15, 0.35, 0.18, 0.3, 0.15, 0.35, 0.25,
      0.3, 0.15, 0.35, 0.18, 0.3, 0.15, 0.35, 0.18,
      0.3, 0.15, 0.35, 0.18, 0.3, 0.2, 0.4, 0.22,
    ],
    leadVoice: 'brass',
    chordVoice: 'stabs',
    bassVoice: 'upright',
    gainScale: 0.84,
  },

  // Act 2 Cinder Caverns: Mysterious echoing subterranean crystal & silk pulse (F# minor)
  act2: {
    bpm: 112,
    stepsPerBar: 16,
    totalSteps: 32,
    bass: [
      42, null, null, 49, null, null, 42, null,
      45, null, null, 49, null, null, 47, null,
      40, null, null, 47, null, null, 40, null,
      44, null, null, 49, null, 47, 45, null,
    ],
    lead: [
      78, null, 73, null, 76, null, 73, 71,
      69, null, null, 73, null, null, 71, null,
      76, null, 71, null, 74, null, 71, 69,
      68, null, 73, null, 71, null, null, null,
    ],
    chord: [
      [61, 66, 69], null, null, null, null, null, null, null,
      [61, 64, 69], null, null, null, null, null, null, null,
      [59, 64, 68], null, null, null, null, null, null, null,
      [61, 65, 68], null, null, null, null, null, null, null,
    ],
    kick: [
      0.7, 0, 0, 0, 0, 0, 0.45, 0, 0.7, 0, 0, 0, 0, 0, 0.35, 0,
      0.7, 0, 0, 0, 0, 0, 0.45, 0, 0.7, 0, 0, 0, 0, 0.4, 0, 0,
    ],
    snare: [
      0, 0, 0, 0, 0.45, 0, 0, 0.25, 0, 0, 0, 0, 0.45, 0, 0, 0,
      0, 0, 0, 0, 0.45, 0, 0, 0.25, 0, 0, 0, 0, 0.5, 0, 0.3, 0,
    ],
    hat: [
      0.22, 0, 0.32, 0.16, 0.22, 0, 0.32, 0.16,
      0.22, 0, 0.32, 0.16, 0.22, 0, 0.32, 0.2,
      0.22, 0, 0.32, 0.16, 0.22, 0, 0.32, 0.16,
      0.22, 0, 0.32, 0.16, 0.22, 0.18, 0.36, 0.18,
    ],
    leadVoice: 'chime',
    chordVoice: 'warm_pad',
    bassVoice: 'upright',
    gainScale: 0.82,
  },

  // Act 3 Molten Core: Driving volcanic forge ostinato (E Phrygian industrial brass & anvil)
  act3: {
    bpm: 124,
    stepsPerBar: 16,
    totalSteps: 32,
    bass: [
      40, 40, null, 47, 40, null, 41, null,
      40, 40, null, 47, 43, null, 41, null,
      40, 40, null, 47, 40, null, 43, null,
      41, null, 40, null, 38, null, 40, null,
    ],
    lead: [
      64, null, 65, null, 67, null, 71, null,
      72, null, 71, 67, 65, null, null, null,
      64, null, 67, null, 71, null, 67, null,
      65, null, 64, 62, 64, null, null, null,
    ],
    chord: [
      [52, 59], null, null, null, [53, 60], null, null, null,
      [52, 59], null, null, null, [55, 62], null, null, null,
      [52, 59], null, null, null, [55, 62], null, null, null,
      [53, 60], null, null, null, [52, 59], null, null, null,
    ],
    kick: [
      0.95, 0, 0, 0.5, 0.85, 0, 0, 0, 0.95, 0, 0, 0.5, 0.85, 0, 0.5, 0,
      0.95, 0, 0, 0.5, 0.85, 0, 0, 0, 0.95, 0, 0.55, 0, 0.85, 0, 0.6, 0,
    ],
    snare: [
      0, 0, 0, 0, 0.72, 0, 0, 0, 0, 0, 0, 0, 0.72, 0, 0, 0.35,
      0, 0, 0, 0, 0.72, 0, 0, 0, 0, 0, 0, 0, 0.78, 0, 0.45, 0,
    ],
    hat: [
      0.32, 0.18, 0.38, 0.18, 0.32, 0.18, 0.38, 0.22,
      0.32, 0.18, 0.38, 0.18, 0.32, 0.18, 0.42, 0.22,
      0.32, 0.18, 0.38, 0.18, 0.32, 0.18, 0.38, 0.22,
      0.32, 0.18, 0.38, 0.22, 0.36, 0.24, 0.44, 0.24,
    ],
    leadVoice: 'anvil_brass',
    chordVoice: 'stabs',
    bassVoice: 'sub_brass',
    gainScale: 0.86,
  },

  // Act 4 Ashen Sanctum: Gothic cathedral pipe-organ & kettle-drum march (D harmonic minor)
  act4: {
    bpm: 116,
    stepsPerBar: 16,
    totalSteps: 32,
    bass: [
      38, null, 38, null, 45, null, 46, null,
      45, null, 41, null, 40, null, 37, null,
      38, null, 38, null, 46, null, 45, null,
      43, null, 41, null, 40, null, 37, null,
    ],
    lead: [
      74, null, 73, null, 74, null, 77, null,
      76, null, 74, null, 73, null, 69, null,
      70, null, 69, null, 70, null, 74, null,
      73, null, 70, null, 69, null, null, null,
    ],
    chord: [
      [57, 62, 65], null, null, null, null, null, null, null,
      [57, 61, 64], null, null, null, null, null, null, null,
      [58, 62, 67], null, null, null, null, null, null, null,
      [57, 61, 64], null, null, null, null, null, null, null,
    ],
    kick: [
      0.9, 0, 0, 0, 0.65, 0, 0.55, 0, 0.9, 0, 0, 0, 0.7, 0, 0, 0,
      0.9, 0, 0, 0, 0.65, 0, 0.55, 0, 0.9, 0, 0, 0, 0.75, 0, 0.5, 0,
    ],
    snare: [
      0, 0, 0, 0, 0.6, 0, 0, 0, 0, 0, 0, 0, 0.6, 0, 0.35, 0,
      0, 0, 0, 0, 0.6, 0, 0, 0, 0, 0, 0, 0, 0.68, 0, 0.4, 0.3,
    ],
    hat: [
      0.24, 0, 0.3, 0, 0.24, 0, 0.3, 0.16,
      0.24, 0, 0.3, 0, 0.24, 0, 0.34, 0.16,
      0.24, 0, 0.3, 0, 0.24, 0, 0.3, 0.16,
      0.24, 0, 0.3, 0.18, 0.28, 0.18, 0.36, 0.2,
    ],
    leadVoice: 'organ',
    chordVoice: 'organ',
    bassVoice: 'sub_brass',
    gainScale: 0.86,
  },

  // The Endless Dark: Moody abyssal sub-brass & echoing celestial celesta ostinato (C natural minor)
  endless_dark: {
    bpm: 114,
    stepsPerBar: 16,
    totalSteps: 32,
    bass: [
      36, null, null, 43, null, null, 36, null,
      39, null, null, 43, null, null, 41, null,
      34, null, null, 41, null, null, 36, null,
      32, null, null, 39, null, 38, 35, null,
    ],
    lead: [
      72, null, 79, null, 75, null, 74, null,
      72, null, null, 67, null, null, 70, null,
      75, null, 74, null, 72, null, 67, null,
      68, null, 72, null, 71, null, null, null,
    ],
    chord: [
      [60, 63, 67], null, null, null, null, null, null, null,
      [58, 63, 67], null, null, null, null, null, null, null,
      [56, 60, 63], null, null, null, null, null, null, null,
      [55, 59, 62], null, null, null, null, null, null, null,
    ],
    kick: [
      0.85, 0, 0, 0, 0, 0, 0.55, 0, 0.85, 0, 0, 0, 0, 0, 0.45, 0,
      0.85, 0, 0, 0, 0, 0, 0.55, 0, 0.85, 0, 0, 0.45, 0, 0, 0.5, 0,
    ],
    snare: [
      0, 0, 0, 0, 0.5, 0, 0, 0.22, 0, 0, 0, 0, 0.5, 0, 0, 0,
      0, 0, 0, 0, 0.5, 0, 0, 0.22, 0, 0, 0, 0, 0.58, 0, 0.34, 0,
    ],
    hat: [
      0.24, 0, 0.32, 0.16, 0.24, 0, 0.32, 0.16,
      0.24, 0, 0.32, 0.16, 0.24, 0, 0.34, 0.18,
      0.24, 0, 0.32, 0.16, 0.24, 0, 0.32, 0.16,
      0.24, 0, 0.32, 0.18, 0.28, 0.18, 0.38, 0.2,
    ],
    leadVoice: 'chime',
    chordVoice: 'warm_pad',
    bassVoice: 'sub_brass',
    gainScale: 0.84,
  },

  // The Eternal Light: Radiant cathedral brass & celestial chime ascent (D Major / Lydian)
  eternal_light: {
    bpm: 120,
    stepsPerBar: 16,
    totalSteps: 32,
    bass: [
      50, null, null, 57, null, null, 50, null,
      47, null, null, 54, null, null, 49, null,
      43, null, null, 50, null, null, 45, null,
      50, null, 57, null, 52, null, 57, null,
    ],
    lead: [
      74, null, 78, null, 81, null, 80, null,
      81, null, 78, null, 76, null, 74, null,
      79, null, 78, null, 76, null, 74, null,
      73, null, 76, null, 81, null, null, null,
    ],
    chord: [
      [62, 66, 69], null, null, null, null, null, null, null,
      [59, 66, 69], null, null, null, null, null, null, null,
      [55, 62, 66], null, null, null, [57, 61, 64], null, null, null,
      [62, 66, 69], null, null, null, [61, 64, 69], null, null, null,
    ],
    kick: [
      0.85, 0, 0, 0, 0.55, 0, 0, 0, 0.85, 0, 0, 0, 0.6, 0, 0.4, 0,
      0.85, 0, 0, 0, 0.55, 0, 0, 0, 0.85, 0, 0.45, 0, 0.7, 0, 0.45, 0,
    ],
    snare: [
      0, 0, 0, 0, 0.52, 0, 0, 0.25, 0, 0, 0, 0, 0.52, 0, 0, 0,
      0, 0, 0, 0, 0.52, 0, 0, 0.25, 0, 0, 0, 0, 0.6, 0, 0.35, 0,
    ],
    hat: [
      0.26, 0.14, 0.34, 0.18, 0.26, 0.14, 0.34, 0.18,
      0.26, 0.14, 0.34, 0.18, 0.26, 0.14, 0.36, 0.22,
      0.26, 0.14, 0.34, 0.18, 0.26, 0.14, 0.34, 0.18,
      0.26, 0.16, 0.36, 0.2, 0.3, 0.2, 0.4, 0.24,
    ],
    leadVoice: 'chime',
    chordVoice: 'organ',
    bassVoice: 'upright',
    gainScale: 0.84,
  },

  // Boss / Miniboss Dreadnought: High-energy brass & double-time snare dogfight climax
  boss: {
    bpm: 132,
    stepsPerBar: 16,
    totalSteps: 32,
    bass: [
      38, 38, 45, 38, 41, 38, 43, 38,
      38, 38, 46, 38, 45, 38, 41, 40,
      38, 38, 45, 38, 41, 38, 43, 38,
      46, 46, 45, 45, 43, 41, 40, 37,
    ],
    lead: [
      74, null, 77, null, 76, 74, 73, null,
      74, null, 79, null, 77, null, 76, null,
      81, null, 79, 77, 76, null, 74, null,
      73, null, 74, null, 76, null, 69, null,
    ],
    chord: [
      [62, 65, 69], null, null, [62, 65, 69], null, null, [62, 67, 70], null,
      [62, 65, 69], null, null, [62, 65, 69], null, null, [61, 64, 69], null,
      [62, 65, 69], null, null, [62, 65, 69], null, null, [62, 67, 70], null,
      [58, 62, 65], null, [60, 64, 67], null, [61, 64, 69], null, null, null,
    ],
    kick: [
      0.95, 0, 0.55, 0, 0.9, 0, 0.55, 0, 0.95, 0, 0.55, 0, 0.9, 0, 0.65, 0,
      0.95, 0, 0.55, 0, 0.9, 0, 0.55, 0, 0.95, 0, 0.65, 0, 0.95, 0, 0.7, 0,
    ],
    snare: [
      0, 0, 0.65, 0, 0, 0.3, 0.65, 0, 0, 0, 0.65, 0, 0, 0.35, 0.72, 0.35,
      0, 0, 0.65, 0, 0, 0.3, 0.65, 0, 0, 0.4, 0.72, 0.4, 0.75, 0.45, 0.8, 0.5,
    ],
    hat: [
      0.36, 0.22, 0.42, 0.24, 0.36, 0.22, 0.42, 0.24,
      0.36, 0.22, 0.42, 0.24, 0.36, 0.22, 0.42, 0.28,
      0.36, 0.22, 0.42, 0.24, 0.36, 0.22, 0.42, 0.24,
      0.36, 0.22, 0.42, 0.24, 0.38, 0.28, 0.46, 0.3,
    ],
    leadVoice: 'anvil_brass',
    chordVoice: 'stabs',
    bassVoice: 'sub_brass',
    gainScale: 0.92,
  },

  // Gilded Baron Bazaar: Jaunty 1930s antique gramophone parlor swing (G Major / E7)
  bazaar: {
    bpm: 108,
    stepsPerBar: 16,
    totalSteps: 32,
    bass: [
      43, null, null, null, 47, null, null, null,
      50, null, null, null, 48, null, null, null,
      45, null, null, null, 48, null, null, null,
      50, null, null, null, 46, null, null, null,
    ],
    lead: [
      71, null, 74, null, 79, null, 76, null,
      74, null, 71, 72, 74, null, null, null,
      72, null, 69, null, 76, null, 74, null,
      72, null, 71, 69, 67, null, null, null,
    ],
    chord: [
      null, null, [59, 62, 67], null, null, null, [59, 62, 67], null,
      null, null, [59, 62, 67], null, null, null, [58, 62, 67], null,
      null, null, [60, 64, 69], null, null, null, [60, 64, 69], null,
      null, null, [60, 62, 66], null, null, null, [60, 62, 66], null,
    ],
    kick: [
      0.55, 0, 0, 0, 0, 0, 0, 0, 0.55, 0, 0, 0, 0, 0, 0, 0,
      0.55, 0, 0, 0, 0, 0, 0, 0, 0.55, 0, 0, 0, 0, 0, 0, 0,
    ],
    snare: [
      0, 0, 0, 0, 0.4, 0, 0, 0.22, 0, 0, 0, 0, 0.4, 0, 0, 0,
      0, 0, 0, 0, 0.4, 0, 0, 0.22, 0, 0, 0, 0, 0.45, 0, 0.25, 0,
    ],
    hat: [
      0.26, 0, 0.16, 0.28, 0.26, 0, 0.16, 0.28,
      0.26, 0, 0.16, 0.28, 0.26, 0, 0.18, 0.3,
      0.26, 0, 0.16, 0.28, 0.26, 0, 0.16, 0.28,
      0.26, 0, 0.16, 0.28, 0.26, 0, 0.2, 0.3,
    ],
    leadVoice: 'parlor',
    chordVoice: 'parlor',
    bassVoice: 'upright',
    gainScale: 0.78,
  },
};

export class MusicEngine {
  private ctx: AudioContext | null = null;
  private busGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sampleBank: import('./audioSamples').AudioSampleBank | null = null;

  private activeTrack: MusicTrackId = 'menu';
  private masterMuted = false;
  private musicMuted = false;
  private ducked = false;

  private stepIndex = 0;
  private nextNoteTime = 0;
  private timerId: number | null = null;

  private activeSampleTrack: MusicTrackId | null = null;
  private activeSampleSource: AudioBufferSourceNode | null = null;
  private activeSampleGain: GainNode | null = null;
  private sampleLoadSeq = 0;

  public attach(
    ctx: AudioContext,
    destination: AudioNode,
    noiseBuffer: AudioBuffer,
    sampleBank?: import('./audioSamples').AudioSampleBank
  ): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;
    this.noiseBuffer = noiseBuffer;
    this.sampleBank = sampleBank ?? null;
    this.busGain = ctx.createGain();
    this.busGain.gain.value = this.computeTargetGain();
    this.busGain.connect(destination);
    this.syncPlayback();
  }

  public onSampleManifestReady(): void {
    this.syncPlayback();
  }

  public setTrack(track: MusicTrackId): void {
    if (this.activeTrack === track) return;
    this.activeTrack = track;
    this.stepIndex = 0;
    if (this.ctx) {
      this.nextNoteTime = Math.max(this.ctx.currentTime + 0.04, this.nextNoteTime);
    }
    this.updateGainRamp(0.18);
    this.syncPlayback();
  }

  public setMasterMuted(muted: boolean): void {
    this.masterMuted = muted;
    this.updateGainRamp(0.05);
    this.syncPlayback();
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    this.updateGainRamp(0.08);
    this.syncPlayback();
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setDucked(ducked: boolean): void {
    if (this.ducked === ducked) return;
    this.ducked = ducked;
    this.updateGainRamp(0.16);
  }

  private computeTargetGain(): number {
    if (this.masterMuted || this.musicMuted) return 0;
    const base = TRACK_PATTERNS[this.activeTrack].gainScale * 0.24;
    return this.ducked ? base * 0.42 : base;
  }

  private updateGainRamp(timeConst: number): void {
    if (!this.ctx || !this.busGain) return;
    this.busGain.gain.setTargetAtTime(
      this.computeTargetGain(),
      this.ctx.currentTime,
      timeConst
    );
  }

  private stopScheduler(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private stopSampledTrack(fadeOutSec = 0.28): void {
    const src = this.activeSampleSource;
    const gain = this.activeSampleGain;
    this.activeSampleSource = null;
    this.activeSampleGain = null;
    this.activeSampleTrack = null;

    if (!src) return;
    if (this.ctx && gain && fadeOutSec > 0) {
      const now = this.ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeOutSec);
      try {
        src.stop(now + fadeOutSec + 0.04);
      } catch {
        // Source may already be stopped
      }
    } else {
      try {
        src.stop();
      } catch {
        // Source may already be stopped
      }
    }
  }

  private startSampledBuffer(
    track: MusicTrackId,
    buffer: AudioBuffer,
    gainScale: number,
    loopStart?: number,
    loopEnd?: number
  ): void {
    if (!this.ctx || !this.busGain) return;
    this.stopSampledTrack(0.28);
    this.stopScheduler();

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    if (loopStart !== undefined && loopStart < buffer.duration) {
      src.loopStart = loopStart;
    }
    if (loopEnd !== undefined && loopEnd > (loopStart ?? 0) && loopEnd <= buffer.duration) {
      src.loopEnd = loopEnd;
    }

    const trackGain = this.ctx.createGain();
    trackGain.gain.setValueAtTime(0.0001, now);
    // Sampled tracks are mastered louder than raw WebAudio synth patterns; scale cleanly into busGain
    trackGain.gain.exponentialRampToValueAtTime(Math.max(0.05, gainScale * 1.4), now + 0.35);

    src.connect(trackGain);
    trackGain.connect(this.busGain);
    src.start(now);

    this.activeSampleSource = src;
    this.activeSampleGain = trackGain;
    this.activeSampleTrack = track;
  }

  private syncPlayback(): void {
    if (!this.ctx) return;
    if (this.masterMuted || this.musicMuted) {
      this.sampleLoadSeq += 1;
      this.stopScheduler();
      this.stopSampledTrack(0.12);
      return;
    }

    const track = this.activeTrack;
    const spec = this.sampleBank?.getMusicSpec(track) ?? null;

    if (!spec || !this.sampleBank) {
      this.sampleLoadSeq += 1;
      this.stopSampledTrack(0.24);
      this.startSchedulerIfNeeded();
      return;
    }

    if (this.activeSampleTrack === track && this.activeSampleSource) {
      this.stopScheduler();
      return;
    }

    const cached = this.sampleBank.getCachedMusicBuffer(track);
    if (cached) {
      this.sampleLoadSeq += 1;
      this.startSampledBuffer(track, cached, spec.gain, spec.loopStart, spec.loopEnd);
      return;
    }

    // Load asynchronously; keep procedural fallback running until decoded (or permanently if load fails)
    this.stopSampledTrack(0.24);
    this.startSchedulerIfNeeded();
    const seq = ++this.sampleLoadSeq;
    void this.sampleBank.loadMusicBuffer(track).then((buf) => {
      if (!buf || seq !== this.sampleLoadSeq) return;
      if (this.masterMuted || this.musicMuted || this.activeTrack !== track) return;
      this.startSampledBuffer(track, buf, spec.gain, spec.loopStart, spec.loopEnd);
    });
  }

  private startSchedulerIfNeeded(): void {
    if (!this.ctx) return;
    if (this.masterMuted || this.musicMuted) {
      this.stopScheduler();
      return;
    }
    if (this.timerId !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.timerId = window.setInterval(() => this.tick(), 35);
  }

  private tick(): void {
    if (!this.ctx || !this.busGain || this.masterMuted || this.musicMuted) return;
    if (this.ctx.state !== 'running') return;

    const pattern = TRACK_PATTERNS[this.activeTrack];
    const stepDur = 60 / pattern.bpm / (pattern.stepsPerBar === 6 ? 2 : 4);

    // Guard against tab-background catch-up bursts
    if (this.nextNoteTime < this.ctx.currentTime - 0.2) {
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
      this.scheduleStep(pattern, this.stepIndex, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % pattern.totalSteps;
    }
  }

  private scheduleStep(
    pattern: TrackPattern,
    step: number,
    time: number,
    stepDur: number
  ): void {
    if (!this.ctx || !this.busGain) return;

    const bassMidi = pattern.bass[step];
    if (bassMidi !== null && bassMidi !== undefined) {
      this.playBass(midiToHz(bassMidi), time, stepDur * 1.85, pattern.bassVoice);
    }

    const leadMidi = pattern.lead[step];
    if (leadMidi !== null && leadMidi !== undefined) {
      this.playLead(midiToHz(leadMidi), time, stepDur * 1.9, pattern.leadVoice);
    }

    const chordMidis = pattern.chord[step];
    if (chordMidis && chordMidis.length > 0) {
      this.playChord(chordMidis, time, stepDur * 3.4, pattern.chordVoice);
    }

    const kickVel = pattern.kick[step] ?? 0;
    if (kickVel > 0) {
      this.playKick(time, kickVel);
    }

    const snareVel = pattern.snare[step] ?? 0;
    if (snareVel > 0) {
      this.playSnare(time, snareVel, pattern.leadVoice === 'anvil_brass');
    }

    const hatVel = pattern.hat[step] ?? 0;
    if (hatVel > 0) {
      this.playBrushHat(time, hatVel);
    }
  }

  private playBass(
    freq: number,
    time: number,
    dur: number,
    voice: 'upright' | 'sub_brass'
  ): void {
    if (!this.ctx || !this.busGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = voice === 'upright' ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(voice === 'upright' ? 360 : 280, time);
    filter.frequency.exponentialRampToValueAtTime(140, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(voice === 'upright' ? 0.38 : 0.28, time + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.busGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playLead(
    freq: number,
    time: number,
    dur: number,
    voice: TrackPattern['leadVoice']
  ): void {
    if (!this.ctx || !this.busGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (voice === 'chime') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 1.4, time);
      filter.Q.setValueAtTime(1.2, time);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.22, time + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur * 1.3);
    } else if (voice === 'organ') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1350, time);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.16, time + 0.025);
      gain.gain.setValueAtTime(0.14, time + dur * 0.75);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur * 1.05);
    } else if (voice === 'parlor') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, time);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.24, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur * 0.9);
    } else {
      // Warm 1930s muted brass horn / anvil brass
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(voice === 'anvil_brass' ? 1450 : 1200, time);
      filter.frequency.exponentialRampToValueAtTime(520, time + dur);
      filter.Q.setValueAtTime(1.8, time);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(voice === 'anvil_brass' ? 0.2 : 0.18, time + 0.022);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    }

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.busGain);
    osc.start(time);
    osc.stop(time + dur * 1.35 + 0.02);
  }

  private playChord(
    midis: ReadonlyArray<number>,
    time: number,
    dur: number,
    voice: TrackPattern['chordVoice']
  ): void {
    if (!this.ctx || !this.busGain) return;
    const perNoteGain =
      (voice === 'stabs' ? 0.075 : voice === 'organ' ? 0.07 : 0.065) /
      Math.max(1, midis.length * 0.6);
    const actualDur = voice === 'stabs' ? Math.min(0.18, dur * 0.45) : dur;

    for (let i = 0; i < midis.length; i += 1) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = voice === 'organ' || voice === 'stabs' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(midiToHz(midis[i]), time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(voice === 'parlor' ? 1200 : 860, time);

      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(perNoteGain, time + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, time + actualDur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.busGain);
      osc.start(time);
      osc.stop(time + actualDur + 0.02);
    }
  }

  private playKick(time: number, vel: number): void {
    if (!this.ctx || !this.busGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
    gain.gain.setValueAtTime(0.32 * vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    osc.connect(gain);
    gain.connect(this.busGain);
    osc.start(time);
    osc.stop(time + 0.14);
  }

  private playSnare(time: number, vel: number, metallicAnvil: boolean): void {
    if (!this.ctx || !this.busGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(metallicAnvil ? 2400 : 1650, time);
    filter.Q.setValueAtTime(metallicAnvil ? 3.2 : 1.1, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18 * vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.095);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.busGain);
    src.start(time);
    src.stop(time + 0.11);
  }

  private playBrushHat(time: number, vel: number): void {
    if (!this.ctx || !this.busGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(5200, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.075 * vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.038);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.busGain);
    src.start(time);
    src.stop(time + 0.045);
  }
}
