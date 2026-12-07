import { GameSettings, MusicTrackId } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;

  private musicTimer: number | null = null;
  private currentMusicMode: 'none' | 'menu' | MusicTrackId = 'none';
  private stepIndex = 0;

  private settings: GameSettings = {
    musicEnabled: true,
    musicVolume: 0.45,
    sfxVolume: 0.75,
    graphicsQuality: 'high',
    controls: 'both',
    matchMusicTrack: 'stadium_pulse',
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();

      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.ambienceGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlockAudio(): void {
    this.ensureContext();
  }

  public updateSettings(next: GameSettings): void {
    this.settings = next;
    this.applyVolumes();
    if (!next.musicEnabled) {
      this.stopMusic();
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(this.settings.musicEnabled ? this.settings.musicVolume * 0.25 : 0, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.45, now, 0.03);
    this.ambienceGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.06, now, 0.1);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    target: 'music' | 'sfx',
    volume = 0.4,
    slideTo?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dest = target === 'music' ? this.musicGain : this.sfxGain;
    if (!dest) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.playTone(620, 0.06, 'triangle', 'sfx', 0.3, 880);
  }

  public playHover(): void {
    this.playTone(440, 0.03, 'sine', 'sfx', 0.12, 500);
  }

  public playPurchase(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(523.25, 0.12, 'triangle', 'sfx', 0.35);
    setTimeout(() => this.playTone(659.25, 0.14, 'triangle', 'sfx', 0.35), 75);
    setTimeout(() => this.playTone(783.99, 0.22, 'sine', 'sfx', 0.4), 150);
  }

  public playError(): void {
    this.playTone(210, 0.16, 'sawtooth', 'sfx', 0.22, 140);
  }

  public playKick(power = 0.5): void {
    const freq = 145 + power * 65;
    this.playTone(freq, 0.11, 'sine', 'sfx', 0.5 + power * 0.3, 42);
    if (power > 0.7) {
      this.playTone(320, 0.09, 'triangle', 'sfx', 0.25, 95);
    }
  }

  public playBounce(intensity = 0.5): void {
    this.playTone(190 + intensity * 80, 0.07, 'sine', 'sfx', 0.2 + intensity * 0.2, 85);
  }

  public playPostHit(): void {
    this.playTone(540, 0.24, 'triangle', 'sfx', 0.4, 480);
    this.playTone(810, 0.18, 'sine', 'sfx', 0.25, 760);
  }

  public playSave(): void {
    this.playTone(260, 0.11, 'square', 'sfx', 0.24, 120);
    setTimeout(() => this.playTone(420, 0.09, 'triangle', 'sfx', 0.22, 560), 40);
  }

  public playWhistle(kind: 'kickoff' | 'fulltime' = 'kickoff'): void {
    const playPip = (delay: number, dur: number) => {
      setTimeout(() => {
        this.playTone(2650, dur, 'sine', 'sfx', 0.22);
        this.playTone(2780, dur, 'triangle', 'sfx', 0.12);
      }, delay);
    };
    if (kind === 'kickoff') {
      playPip(0, 0.28);
    } else {
      playPip(0, 0.18);
      playPip(240, 0.18);
      playPip(480, 0.45);
    }
  }

  public playGoal(isPlayerGoal: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Stadium horn chord
    const notes = isPlayerGoal ? [261.63, 329.63, 392.0, 523.25] : [220, 261.63, 329.63];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.48, 'sawtooth', 'sfx', 0.18), idx * 55);
    });

    // Crowd roar noise burst
    if (this.sfxGain) {
      const bufferSize = ctx.sampleRate * 1.1;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.55;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = isPlayerGoal ? 900 : 520;
      filter.Q.value = 0.8;

      const g = ctx.createGain();
      const now = ctx.currentTime;
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(isPlayerGoal ? 0.55 : 0.28, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
    }
  }

  public startStadiumAmbience(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.ambienceGain || this.ambienceSource) return;

    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;

    src.connect(filter);
    filter.connect(this.ambienceGain);
    src.start();
    this.ambienceSource = src;
  }

  public stopStadiumAmbience(): void {
    if (this.ambienceSource) {
      try {
        this.ambienceSource.stop();
        this.ambienceSource.disconnect();
      } catch {
        // ignore
      }
      this.ambienceSource = null;
    }
  }

  public startMusic(mode: 'menu' | MusicTrackId): void {
    if (!this.settings.musicEnabled || mode === 'silent') {
      this.stopMusic();
      return;
    }
    if (this.currentMusicMode === mode && this.musicTimer !== null) return;

    this.stopMusic();
    this.currentMusicMode = mode;
    this.stepIndex = 0;

    const patterns: Record<string, { tempoMs: number; bass: number[]; lead: number[] }> = {
      menu: {
        tempoMs: 220,
        bass: [110, 0, 110, 130.81, 146.83, 0, 130.81, 98],
        lead: [440, 0, 523.25, 587.33, 659.25, 0, 587.33, 493.88],
      },
      stadium_pulse: {
        tempoMs: 165,
        bass: [98, 98, 130.81, 98, 146.83, 146.83, 130.81, 110],
        lead: [392, 0, 493.88, 523.25, 587.33, 0, 523.25, 440],
      },
      champion_synth: {
        tempoMs: 185,
        bass: [130.81, 0, 164.81, 196, 174.61, 0, 146.83, 130.81],
        lead: [523.25, 659.25, 783.99, 0, 698.46, 659.25, 587.33, 523.25],
      },
      retro_cup: {
        tempoMs: 155,
        bass: [146.83, 146.83, 220, 146.83, 196, 196, 174.61, 164.81],
        lead: [587.33, 739.99, 880, 739.99, 783.99, 659.25, 587.33, 523.25],
      },
    };

    const p = patterns[mode] || patterns.menu;

    this.musicTimer = window.setInterval(() => {
      if (!this.settings.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.stepIndex % p.bass.length;
      const bassNote = p.bass[idx];
      const leadNote = p.lead[idx];
      if (bassNote > 0) this.playTone(bassNote, p.tempoMs / 1000 * 0.9, 'triangle', 'music', 0.25);
      if (leadNote > 0 && (this.stepIndex % 2 === 0 || mode !== 'menu')) {
        this.playTone(leadNote, p.tempoMs / 1000 * 0.75, 'sine', 'music', 0.16);
      }
      this.stepIndex++;
    }, p.tempoMs);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.currentMusicMode = 'none';
  }
}

export const soundEngine = new SoundEngine();
