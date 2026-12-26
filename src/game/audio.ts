import type { PieceStyle, ThemeId, ThreatLevel } from './types';

class CaroAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.7;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const savedMute = window.localStorage.getItem('caro3d_muted');
        const savedVol = window.localStorage.getItem('caro3d_volume');
        if (savedMute === '1') this.muted = true;
        if (savedVol !== null) {
          const v = Number(savedVol);
          if (!Number.isNaN(v)) this.volume = Math.max(0, Math.min(1, v));
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.001) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      window.localStorage.setItem('caro3d_muted', muted ? '1' : '0');
    } catch {
      // Ignore
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.volume > 0 && this.muted) {
      this.muted = false;
    }
    try {
      window.localStorage.setItem('caro3d_volume', String(this.volume));
      window.localStorage.setItem('caro3d_muted', this.muted ? '1' : '0');
    } catch {
      // Ignore
    }
  }

  /**
   * Tactile stone/piece placement sound with subtle pitch variation and material timbre.
   */
  public playPlace(theme: ThemeId, style: PieceStyle): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.volume * 0.48, now);
    masterGain.connect(ctx.destination);

    // 1. Crisp transient snap (filtered short noise burst)
    const bufferSize = Math.floor(ctx.sampleRate * 0.035);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      theme === 'cyberpunk' ? 2400 * jitter : style === 'stones' ? 1950 * jitter : 1450 * jitter,
      now,
    );
    filter.Q.setValueAtTime(theme === 'cyberpunk' ? 3.2 : 1.8, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.65, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(masterGain);
    noise.start(now);

    // 2. Resonant wooden/stone body knock
    const osc = ctx.createOscillator();
    osc.type = theme === 'cyberpunk' ? 'triangle' : 'sine';
    const baseFreq =
      theme === 'cyberpunk'
        ? 440
        : theme === 'marble'
          ? 520
          : theme === 'notebook'
            ? 340
            : style === 'stones'
              ? 390
              : 295;
    osc.frequency.setValueAtTime(baseFreq * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42 * jitter, now + 0.09);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.55, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(oscGain);
    oscGain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /**
   * Plays threat alerts clearly distinguished from normal placement sounds.
   * Level 1 (Open 3): Tense dual-tone harmonic chime.
   * Level 2 (Open/Blocked 4 or Double Threat): Dramatic double-strike check alarm + low sub swell.
   */
  public playThreatAlert(level: ThreatLevel): void {
    if (level === 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.05;
    const master = ctx.createGain();
    master.gain.setValueAtTime(this.volume * (level === 2 ? 0.55 : 0.36), now);
    master.connect(ctx.destination);

    if (level === 1) {
      // Open-3 warning: crisp tense ascending fifth
      const freqs = [587.33, 880.0]; // D5 -> A5
      freqs.forEach((f, idx) => {
        const t = now + idx * 0.09;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.42, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 0.36);
      });
      return;
    }

    // Level 2: Dramatic "Chiếu Tứ" check alarm (urgent metallic double pulse + sub impact)
    const pulses = [0, 0.14];
    pulses.forEach((offset, idx) => {
      const t = now + offset;
      const base = idx === 0 ? 698.46 : 932.33; // F5 -> Bb5 dramatic minor-tension jump

      // Sharp brassy alert overtone
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(base, t);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(base * 1.5, t);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2600, t);
      filter.frequency.exponentialRampToValueAtTime(700, t + 0.32);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.45, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(g);
      g.connect(master);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.38);
      osc2.stop(t + 0.38);
    });

    // Sub-bass tension impact
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.45);
    const subG = ctx.createGain();
    subG.gain.setValueAtTime(0.55, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(subG);
    subG.connect(master);
    sub.start(now);
    sub.stop(now + 0.5);
  }

  /**
   * Bright celebratory victory fanfare chord arpeggio.
   */
  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.04;
    const master = ctx.createGain();
    master.gain.setValueAtTime(this.volume * 0.5, now);
    master.connect(ctx.destination);

    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // C5 E5 G5 C6 E6
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.38, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);

      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  }

  public playUndo(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.volume * 0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}

export const caroAudio = new CaroAudioEngine();
