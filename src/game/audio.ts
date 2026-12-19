import { AudioSampleBank, SfxPlaybackOverrides, SfxSampleKey } from './audioSamples';
import { MusicEngine, MusicTrackId } from './musicEngine';
import { ProjectileArchetype, Rarity } from './types';

export type { MusicTrackId };

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private music = new MusicEngine();
  private samples = new AudioSampleBank(() => this.music.onSampleManifestReady());
  private muted = false;
  private lastShotTime = 0;
  private lastHitTime = 0;
  private lastTriggerTime = 0;
  private lastFxTime = 0;
  private lastSkimTime = 0;

  private tryPlaySample(key: SfxSampleKey, overrides?: SfxPlaybackOverrides): boolean {
    if (!this.masterGain) return false;
    return this.samples.tryPlaySfx(key, this.masterGain, overrides);
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.max(1, Math.floor(ctx.sampleRate * 1.0));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    volume: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq?: number,
    q = 1.2
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }
    filter.Q.setValueAtTime(q, startTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.001, volume), startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.28;
      this.masterGain.connect(this.ctx.destination);
      const noiseBuf = this.ensureNoiseBuffer(this.ctx);
      this.samples.init(this.ctx);
      this.music.attach(this.ctx, this.masterGain, noiseBuf, this.samples);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.music.setMasterMuted(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.28,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicMuted(muted: boolean): void {
    this.music.setMusicMuted(muted);
  }

  public isMusicMuted(): boolean {
    return this.music.isMusicMuted();
  }

  public setMusicTrack(track: MusicTrackId): void {
    this.music.setTrack(track);
  }

  public setMusicDuck(ducked: boolean): void {
    this.music.setDucked(ducked);
  }

  public playUiLatch(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('ui_latch')) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
    this.playNoiseBurst(now, 0.025, 0.05, 'bandpass', 2400, 1200, 2.0);
  }

  public playShot(type: ProjectileArchetype): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShotTime < 0.045) return;
    this.lastShotTime = now;
    if (this.tryPlaySample(`shot_${type}`)) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (type === 'rivet') {
      // Crisp punchy brass bolt snap + mechanical breech click foley
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.055);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      this.playNoiseBurst(now, 0.032, 0.075, 'bandpass', 2300, 950, 1.8);
    } else if (type === 'flak') {
      // Hollow brass flak cannon thump + concussive powder blast
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(54, now + 0.1);
      gain.gain.setValueAtTime(0.17, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      this.playNoiseBurst(now, 0.095, 0.14, 'lowpass', 950, 220, 1.0);
    } else if (type === 'flare') {
      // Rising signal-flare hiss-whistle + phosphorus ignition whoosh
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.075);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      this.playNoiseBurst(now, 0.09, 0.08, 'bandpass', 1800, 3600, 2.2);
    } else if (type === 'arc') {
      // Sharp electric magneto-zap + high-voltage crackle transient
      osc.type = 'sine';
      osc.frequency.setValueAtTime(820, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.05);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      this.playNoiseBurst(now, 0.045, 0.085, 'highpass', 3600, 1900, 1.4);
    } else if (type === 'napalm') {
      // Heavy muffled canister lob + pneumatic tube thump
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
      gain.gain.setValueAtTime(0.19, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      this.playNoiseBurst(now, 0.11, 0.12, 'lowpass', 720, 180, 1.1);
    } else if (type === 'mortar') {
      // Deep forged crucible thump with sizzling slag tail
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(132, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
      gain.gain.setValueAtTime(0.19, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      this.playNoiseBurst(now, 0.13, 0.14, 'bandpass', 640, 160, 0.9);
    } else if (type === 'soul_lance') {
      // Crystalline crimson lance chime-pierce + resonant air slice
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.085);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      this.playNoiseBurst(now, 0.06, 0.065, 'bandpass', 3200, 1400, 2.4);
    } else if (type === 'hoarfrost') {
      // Crisp crystalline icicle lance zip + high frost chime
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1140, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.065);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      this.playNoiseBurst(now, 0.05, 0.065, 'highpass', 3800, 2200, 2.2);
    } else if (type === 'cryo_spire') {
      // Resonant cryogenic condenser launch hum + crystal lock chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.095);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      this.playNoiseBurst(now, 0.08, 0.07, 'bandpass', 2800, 1600, 2.6);
    } else if (type === 'glacial_pincer') {
      // Twin ice-scythe scissor-arc whoosh + cold metallic ring
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.09);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      this.playNoiseBurst(now, 0.085, 0.09, 'bandpass', 2400, 3800, 2.0);
    } else if (type === 'vitriol') {
      // Pressurized glass ampoule pop + caustic spray hiss
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(170, now + 0.06);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      this.playNoiseBurst(now, 0.075, 0.09, 'bandpass', 2900, 1400, 1.9);
    } else if (type === 'caustic_bellows') {
      // Heavy pressurized bellows vapor-vent blast + sizzling acid roar
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.11);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      this.playNoiseBurst(now, 0.12, 0.13, 'bandpass', 1800, 680, 1.1);
    } else if (type === 'blight_wasp') {
      // Buzzy mechanical hornet swarm release trill
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.055);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      this.playNoiseBurst(now, 0.065, 0.07, 'bandpass', 3200, 2200, 3.2);
    } else if (type === 'bolas') {
      // Whipping taut cable twang + spinning twin-weight whoosh
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(510, now + 0.06);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      this.playNoiseBurst(now, 0.08, 0.075, 'bandpass', 1400, 2400, 1.8);
    } else if (type === 'beam') {
      // Carbon-arc searchlight capacitor snap + searing optical crackle
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.095);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      this.playNoiseBurst(now, 0.085, 0.11, 'highpass', 2800, 4200, 1.6);
    } else if (type === 'orbital') {
      // Clockwork brass flywheel release chime + spring ratchet
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.07);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      this.playNoiseBurst(now, 0.045, 0.055, 'bandpass', 2600, 1800, 3.0);
    } else if (type === 'siren') {
      // Classic falling dive-bomber Jericho whistle sweep
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
      this.playNoiseBurst(now, 0.09, 0.06, 'bandpass', 2200, 900, 2.5);
    } else if (type === 'chaff') {
      // Wide propwash air-shear swoosh + brass foil scatter hiss
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(96, now + 0.095);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      this.playNoiseBurst(now, 0.11, 0.13, 'bandpass', 1600, 620, 0.9);
    } else if (type === 'ball_lightning') {
      // Resonant high-voltage storm orb hum + crackling ozone discharge
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(145, now + 0.11);
      gain.gain.setValueAtTime(0.115, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      this.playNoiseBurst(now, 0.09, 0.095, 'highpass', 3200, 1900, 2.2);
    } else {
      // Whirling steel sawblade / glaive launch + metallic zip
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(185, now + 0.08);
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      this.playNoiseBurst(now, 0.065, 0.07, 'bandpass', 2800, 1100, 2.5);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playCritPing(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.05) return;
    this.lastFxTime = now;
    if (this.tryPlaySample('crit_ping')) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playCryoShatter(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.05) return;
    this.lastFxTime = now;

    // Layered crystalline glass-chime crunch + high frosty burst
    const chime1 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    chime1.type = 'triangle';
    chime1.frequency.setValueAtTime(1680, now);
    chime1.frequency.exponentialRampToValueAtTime(840, now + 0.14);
    g1.gain.setValueAtTime(0.13, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    chime1.connect(g1);
    g1.connect(this.masterGain);
    chime1.start(now);
    chime1.stop(now + 0.17);

    const chime2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    chime2.type = 'sine';
    chime2.frequency.setValueAtTime(2340, now + 0.015);
    chime2.frequency.exponentialRampToValueAtTime(1260, now + 0.18);
    g2.gain.setValueAtTime(0.1, now + 0.015);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    chime2.connect(g2);
    g2.connect(this.masterGain);
    chime2.start(now + 0.015);
    chime2.stop(now + 0.2);

    this.playNoiseBurst(now, 0.12, 0.14, 'highpass', 3600, 1800, 1.8);
  }

  public playAcidSizzle(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.055) return;
    this.lastFxTime = now;

    // Bubbling caustic pop + pressurized acid sizzle hiss
    const pop = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(240, now);
    pop.frequency.exponentialRampToValueAtTime(520, now + 0.065);
    popGain.gain.setValueAtTime(0.1, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    pop.connect(popGain);
    popGain.connect(this.masterGain);
    pop.start(now);
    pop.stop(now + 0.09);

    this.playNoiseBurst(now, 0.13, 0.12, 'bandpass', 3400, 1400, 2.2);
  }

  public playArmorBreak(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('armor_break')) return;
    const now = this.ctx.currentTime;
    // Layered metallic armor-plate shatter clang + high harmonic ping
    const clang = this.ctx.createOscillator();
    const clangGain = this.ctx.createGain();
    clang.type = 'sawtooth';
    clang.frequency.setValueAtTime(340, now);
    clang.frequency.exponentialRampToValueAtTime(115, now + 0.18);
    clangGain.gain.setValueAtTime(0.16, now);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    clang.connect(clangGain);
    clangGain.connect(this.masterGain);
    clang.start(now);
    clang.stop(now + 0.21);

    const ring = this.ctx.createOscillator();
    const ringGain = this.ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(1120, now);
    ring.frequency.exponentialRampToValueAtTime(620, now + 0.22);
    ringGain.gain.setValueAtTime(0.12, now);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    ring.connect(ringGain);
    ringGain.connect(this.masterGain);
    ring.start(now);
    ring.stop(now + 0.25);

    this.playNoiseBurst(now, 0.14, 0.16, 'bandpass', 2600, 950, 2.2);
  }

  public playRicochetPing(bounceStack: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.045) return;
    this.lastFxTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const base = 540 + Math.min(3, bounceStack) * 145;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.065);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playNapalmIgnite(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.07) return;
    this.lastFxTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
    // Layered kerosene whoosh flame foley
    this.playNoiseBurst(now, 0.24, 0.15, 'bandpass', 1100, 320, 0.9);
  }

  public playAirburstPop(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.055) return;
    this.lastFxTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.09);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
    // Crisp flak shrapnel crack foley
    this.playNoiseBurst(now, 0.085, 0.13, 'bandpass', 1600, 480, 1.3);
  }

  public playTriggerCascade(depth: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTriggerTime < 0.04) return;
    this.lastTriggerTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 520 + Math.min(3, depth) * 190;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.07);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playHit(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHitTime < 0.032) return;
    this.lastHitTime = now;
    if (this.tryPlaySample('hit')) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.04);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
    this.playNoiseBurst(now, 0.025, 0.055, 'bandpass', 1500, 620, 1.6);
  }

  public playEnemyExplode(isBoss = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample(isBoss ? 'boss_explode' : 'enemy_explode')) return;
    const now = this.ctx.currentTime;
    const dur = isBoss ? 0.65 : 0.24;

    // Deep low-end boom body
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isBoss ? 132 : 175, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + dur);

    gain.gain.setValueAtTime(isBoss ? 0.34 : 0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    // Layered filtered explosion debris & acoustic rumble foley
    this.playNoiseBurst(
      now,
      isBoss ? 0.72 : 0.26,
      isBoss ? 0.3 : 0.17,
      'lowpass',
      isBoss ? 1200 : 1450,
      140,
      0.85
    );
    if (isBoss) {
      // Secondary staggered brass-hull rupture crackle on boss defeat
      this.playNoiseBurst(now + 0.14, 0.45, 0.22, 'bandpass', 920, 210, 1.1);
    }
  }

  public playPlayerHit(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('player_hit')) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.linearRampToValueAtTime(84, now + 0.26);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
    // Airframe rivet crunch impact noise
    this.playNoiseBurst(now, 0.18, 0.22, 'lowpass', 1400, 240, 1.2);
  }

  public playEvade(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('evade')) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
    // Crisp slipstream wind-whoosh foley
    this.playNoiseBurst(now, 0.14, 0.1, 'bandpass', 900, 2900, 1.8);
  }

  /**
   * Very quiet near-miss "whff" when an enemy bullet skims Barnaby's painted wings without
   * touching the hitbox. Rate-limited to ~6/s so dense volleys never turn into noise.
   */
  public playSkim(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSkimTime < 0.16) return;
    this.lastSkimTime = now;
    this.playNoiseBurst(now, 0.07, 0.035, 'bandpass', 1500, 3600, 2.4);
  }

  public playShieldAbsorb(broke: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample(broke ? 'shield_break' : 'shield_absorb')) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = broke ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(broke ? 680 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(broke ? 170 : 340, now + (broke ? 0.24 : 0.11));
    gain.gain.setValueAtTime(broke ? 0.22 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (broke ? 0.26 : 0.12));

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (broke ? 0.28 : 0.14));
    // Glassy energy-coil shatter / hum transient
    this.playNoiseBurst(
      now,
      broke ? 0.26 : 0.075,
      broke ? 0.18 : 0.07,
      'highpass',
      broke ? 2200 : 3400,
      broke ? 900 : 2100,
      1.6
    );
  }

  public playLootPickup(rarity: Rarity, isWeapon: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const isRare =
      isWeapon || rarity === 'ace' || rarity === 'warden' || rarity === 'mythic';
    if (this.tryPlaySample(isRare ? 'loot_rare' : 'loot_pickup')) return;
    const now = this.ctx.currentTime;
    const notes =
      rarity === 'mythic'
        ? [523.25, 659.25, 783.99, 1046.5]
        : rarity === 'warden'
          ? [493.88, 622.25, 739.99, 987.77]
          : rarity === 'ace'
            ? [493.88, 659.25, 880]
            : rarity === 'brass'
              ? [440, 554.37, 659.25]
              : [392, 523.25];

    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * (isWeapon ? 0.055 : 0.045);

      osc.type = isWeapon ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  }

  public playBossHorn(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('boss_horn')) return;
    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.78);
    filter.Q.setValueAtTime(1.8, now);
    filter.connect(this.masterGain);

    [65.41, 130.81, 196.0].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.94, now + 0.74);
      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(now);
      osc.stop(now + 0.82);
    });
    // Compressed air-horn hiss
    this.playNoiseBurst(now, 0.45, 0.06, 'bandpass', 520, 260, 2.2);
  }

  public playWaveModifierAlert(kind: 'event' | 'treasure' | 'swarm'): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes =
      kind === 'treasure'
        ? [587.33, 739.99, 880, 1174.66]
        : kind === 'swarm'
          ? [329.63, 293.66, 392.0]
          : [392.0, 493.88, 587.33];

    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.065;
      osc.type = kind === 'treasure' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playBeaconSecured(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.05;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playTreasureJackpot(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playFlakDetonate(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('flak_detonate')) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
    // Sharp anti-aircraft flak crack + shrapnel scatter
    this.playNoiseBurst(now, 0.16, 0.19, 'bandpass', 1150, 260, 1.3);
    this.playNoiseBurst(now + 0.025, 0.11, 0.08, 'highpass', 2400, 1400, 1.2);
  }

  public playLavaBurst(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.06) return;
    this.lastFxTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
    // Magma eruption hiss & rumble
    this.playNoiseBurst(now, 0.24, 0.14, 'lowpass', 780, 180, 1.1);
  }

  public playThermalCharge(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.055) return;
    this.lastFxTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playCrimsonHose(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.08) return;
    this.lastFxTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.42);
    gain.gain.setValueAtTime(0.17, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.48);
    // High-pressure crimson jet spray
    this.playNoiseBurst(now, 0.36, 0.12, 'bandpass', 620, 1450, 1.5);
  }

  public playGiantCannonCharge(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Rising pneumatic brass boiler-whine + low turbine rumble
    const whine = this.ctx.createOscillator();
    const whineGain = this.ctx.createGain();
    whine.type = 'sawtooth';
    whine.frequency.setValueAtTime(155, now);
    whine.frequency.exponentialRampToValueAtTime(540, now + 0.68);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1380, now + 0.68);
    filter.Q.setValueAtTime(2.6, now);

    whineGain.gain.setValueAtTime(0.018, now);
    whineGain.gain.linearRampToValueAtTime(0.17, now + 0.56);
    whineGain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);

    whine.connect(filter);
    filter.connect(whineGain);
    whineGain.connect(this.masterGain);
    whine.start(now);
    whine.stop(now + 0.78);

    // Steam pressure hiss swelling toward launch
    this.playNoiseBurst(now + 0.08, 0.56, 0.09, 'bandpass', 760, 2100, 1.8);
  }

  public playGiantCannonBoom(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Deep sub-bass naval cannon thump
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(132, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.5);

    // Metallic brass breach ring
    const clang = this.ctx.createOscillator();
    const clangGain = this.ctx.createGain();
    clang.type = 'triangle';
    clang.frequency.setValueAtTime(295, now);
    clang.frequency.exponentialRampToValueAtTime(92, now + 0.24);
    clangGain.gain.setValueAtTime(0.18, now);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    clang.connect(clangGain);
    clangGain.connect(this.masterGain);
    clang.start(now);
    clang.stop(now + 0.28);

    // Thunderous blast crackle
    this.playNoiseBurst(now, 0.42, 0.22, 'lowpass', 1400, 160, 0.9);
  }

  public playSilkLoomStrum(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Eerie crystalline harp-web arpeggio + taut silk snap
    [523.25, 659.25, 830.61, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.04, start + 0.26);
      gain.gain.setValueAtTime(0.095, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
    this.playNoiseBurst(now, 0.24, 0.075, 'highpass', 2400, 4200, 2.2);
  }

  public playFurnaceBeamRoar(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Deep industrial blast-furnace plasma jet roar
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(98, now);
    sub.frequency.exponentialRampToValueAtTime(54, now + 0.85);
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(420, now);
    lpf.frequency.exponentialRampToValueAtTime(190, now + 0.85);
    subGain.gain.setValueAtTime(0.24, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    sub.connect(lpf);
    lpf.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.92);
    this.playNoiseBurst(now, 0.82, 0.19, 'bandpass', 520, 1280, 1.1);
  }

  public playVoidBlink(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.055) return;
    this.lastFxTime = now;

    // Crystalline phase-shift shimmer (descending + ascending harmonic bell pair)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.17);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
    this.playNoiseBurst(now, 0.14, 0.075, 'bandpass', 2400, 920, 2.2);
  }

  public playVoidBeam(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Deep celestial eclipse hum + antique brass astrolabe chime
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(65.4, now + 0.78);
    subGain.gain.setValueAtTime(0.22, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.82);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.84);

    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(523.25, now);
    chime.frequency.exponentialRampToValueAtTime(392.0, now + 0.55);
    chimeGain.gain.setValueAtTime(0.11, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    chime.connect(chimeGain);
    chimeGain.connect(this.masterGain);
    chime.start(now);
    chime.stop(now + 0.62);

    this.playNoiseBurst(now, 0.68, 0.12, 'bandpass', 780, 1850, 1.8);
  }

  public playCleaverSlash(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.06) return;
    this.lastFxTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.15);
    gain.gain.setValueAtTime(0.17, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
    // Razor steel air-slice foley
    this.playNoiseBurst(now, 0.14, 0.14, 'highpass', 2800, 1100, 1.8);
  }

  public playCoinClink(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('coin_clink')) return;
    const now = this.ctx.currentTime;
    [1174.66, 1567.98].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.042;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, start + 0.09);
      gain.gain.setValueAtTime(0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.12);
    });
  }

  public playBazaarOpen(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('bazaar_open')) return;
    const now = this.ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playBazaarRestock(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('bazaar_restock')) return;
    const now = this.ctx.currentTime;
    [310, 465, 620, 932].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.038;
      osc.type = idx < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.16);
    });
  }

  public playRadioChirp(
    pitchHz = 620,
    voice: 'hero' | 'boss' | 'merchant' = 'hero'
  ): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Brief warm bandpass-filtered static burst (~55ms)
    const sampleRate = this.ctx.sampleRate;
    const burstLen = Math.max(1, Math.floor(sampleRate * 0.055));
    const noiseBuf = this.ctx.createBuffer(1, burstLen, sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < burstLen; i += 1) {
      const env = Math.sin((i / burstLen) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.35;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.Q.setValueAtTime(2.4, now);
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.06, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(now);

    // Subtle vintage cockpit comm chirp pitched by speaker archetype
    const notes =
      voice === 'boss'
        ? [pitchHz * 1.12, pitchHz * 0.86]
        : voice === 'merchant'
          ? [pitchHz, pitchHz * 1.25]
          : [pitchHz * 0.92, pitchHz * 1.14];

    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + 0.018 + idx * 0.042;
      osc.type = voice === 'boss' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.065, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.055);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.062);
    });
  }

  public playWarrantStamp(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('warrant_stamp')) return;
    const now = this.ctx.currentTime;
    // Heavy wax-seal thud + crimson brass dispatch fanfare
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    thudGain.gain.setValueAtTime(0.24, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.2);

    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + 0.05 + idx * 0.05;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playCraftOrbStrike(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.tryPlaySample('craft_orb_strike')) return;
    const now = this.ctx.currentTime;
    // Crisp anvil ring + shimmering harmonic overtone
    [587.33, 880, 1174.66, 1760].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.032;
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, start + 0.26);
      gain.gain.setValueAtTime(idx === 0 ? 0.18 : 0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playEscrowUnlock(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Tumbler vault click followed by triumphant ascending chord
    [392.0, 523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playVaultCoinVolley(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.065) return;
    this.lastFxTime = now;
    [987.77, 1318.51, 1567.98].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.03;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.16);
    });
    this.playNoiseBurst(now, 0.14, 0.09, 'bandpass', 1800, 3200, 1.8);
  }

  public playSanctuaryLock(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Resonant obsidian bell chime + celestial harmonic shimmer signaling Nyx's Sanctuary setpiece
    [220, 329.63, 440, 659.25].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.035;
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, start + 0.55);
      gain.gain.setValueAtTime(idx === 0 ? 0.16 : 0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.58);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  }

  public playBossStaggerBreak(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Crisp shattering chord + triumphant golden brass swell signaling +35% Stagger punish window
    this.playNoiseBurst(now, 0.18, 0.14, 'bandpass', 950, 2600, 1.4);
    [293.66, 440, 587.33, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + 0.02 + idx * 0.028;
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, start + 0.34);
      gain.gain.setValueAtTime(idx < 2 ? 0.12 : 0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.4);
    });
  }

  public playSwarmChitter(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.08) return;
    this.lastFxTime = now;
    // Rapid chittering flutter alerting incoming Void Mite / Eclipse Locust swarm wave
    [720, 960, 840, 1180, 920].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.036;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.78, start + 0.045);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.05);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.055);
    });
  }
  public playMawSonarPing(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Deep abyssal brass bathysphere sonar ping + shimmering teal overtone
    [392.0, 587.33, 783.99].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.045;
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, start + 0.52);
      gain.gain.setValueAtTime(idx === 0 ? 0.17 : 0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.56);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  public playShardPickup(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.04) return;
    this.lastFxTime = now;
    if (this.tryPlaySample('shard_pickup')) return;
    [783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.025;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  }

  public playPrismLock(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.05) return;
    this.lastFxTime = now;
    // Crystalline cathedral glass resonance chord locking a prism tripwire or relay
    [587.33, 880.0, 1174.66].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.03;
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, start + 0.24);
      gain.gain.setValueAtTime(idx === 0 ? 0.1 : 0.07, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playSunDiscRicochet(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.04) return;
    this.lastFxTime = now;
    // Crisp metallic brass-chime wall bank ricochet
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.12);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playHaloMineChime(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.06) return;
    this.lastFxTime = now;
    // Radiant golden cathedral bell pulse for expanding Notched Halo-Mines
    [523.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.04;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playSolarSealPickup(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFxTime < 0.04) return;
    this.lastFxTime = now;
    if (this.tryPlaySample('solar_seal_pickup')) return;
    // Bright D-major gilded sunburst chime for Solar Seal pickups
    [587.33, 739.99, 880.0, 1174.66].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.024;
      osc.type = idx === 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  }
}

export const soundEngine = new SoundEngine();
