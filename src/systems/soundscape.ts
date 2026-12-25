import type { AtmosphereId } from "../config/atmospheres";

/**
 * Procedural WebAudio East-Asian Mythic Soundscape
 * Synthesizes warm Tanggu ocean swell, mountain wind, pentatonic guzheng/wind-chime notes,
 * and a deep resonant bronze temple bell on Solar Ascent & atmosphere shifts.
 * Zero external audio files required; respects browser autoplay gesture policies.
 */
export class MythicSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private enabled = false;
  private chimeTimer: number | null = null;
  private atmosphere: AtmosphereId = "dawn";

  // D-major / Gong pentatonic mythic scale frequencies (Hz)
  private readonly scales: Record<AtmosphereId, readonly number[]> = {
    dawn: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0],
    eclipse: [220.0, 233.08, 293.66, 329.63, 349.23, 440.0, 466.16, 587.33],
    starry: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99],
  };

  public get isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (this.enabled) {
      this.disable();
    } else {
      this.enable();
    }
    return this.enabled;
  }

  public enable(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.buildAmbientGraph(this.ctx);
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.32, now, 0.45);
      }
      this.enabled = true;
      this.applyAtmosphereTone();
      this.startChimeLoop();
      this.playTempleBell(0.45);
    } catch {
      this.enabled = false;
    }
  }

  public disable(): void {
    this.enabled = false;
    this.stopChimeLoop();
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
  }

  public setAtmosphere(id: AtmosphereId): void {
    this.atmosphere = id;
    if (!this.enabled) return;
    this.applyAtmosphereTone();
    this.playTempleBell(0.38);
  }

  public playSolarAscentChime(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    this.playTempleBell(0.62);
    // Ascending mythic pentatonic arpeggio sweep
    const notes = this.scales[this.atmosphere];
    const startIdx = Math.min(2, notes.length - 4);
    for (let i = 0; i < 4; i++) {
      const freq = notes[(startIdx + i) % notes.length];
      window.setTimeout(() => {
        if (this.enabled) this.playPluck(freq, 0.22 - i * 0.03);
      }, 110 + i * 135);
    }
  }

  private buildAmbientGraph(ctx: AudioContext): void {
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(ctx.destination);

    // Filtered pink-ish noise buffer for swirling Tanggu ocean & mountain breeze
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.65;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 0.85;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.36;

    // Gentle ocean swell LFO modulating filter frequency
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 115;
    lfo.connect(lfoGain);
    lfoGain.connect(this.windFilter.frequency);
    lfo.start();

    noiseSrc.connect(this.windFilter);
    this.windFilter.connect(windGain);
    windGain.connect(this.masterGain);
    noiseSrc.start();

    // Warm harmonic mythic fifth drone (D2 + A2)
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.12;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 260;

    this.droneOscA = ctx.createOscillator();
    this.droneOscA.type = "sine";
    this.droneOscA.frequency.value = 73.42; // D2

    this.droneOscB = ctx.createOscillator();
    this.droneOscB.type = "triangle";
    this.droneOscB.frequency.value = 110.0; // A2

    this.droneOscA.connect(droneFilter);
    this.droneOscB.connect(droneFilter);
    droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);

    this.droneOscA.start();
    this.droneOscB.start();
  }

  private applyAtmosphereTone(): void {
    if (!this.ctx || !this.droneOscA || !this.droneOscB || !this.windFilter) return;
    const now = this.ctx.currentTime;
    if (this.atmosphere === "dawn") {
      this.droneOscA.frequency.setTargetAtTime(73.42, now, 0.8); // D2
      this.droneOscB.frequency.setTargetAtTime(110.0, now, 0.8); // A2
      this.windFilter.frequency.setTargetAtTime(360, now, 0.8);
    } else if (this.atmosphere === "eclipse") {
      this.droneOscA.frequency.setTargetAtTime(55.0, now, 0.8); // A1 deep ominous
      this.droneOscB.frequency.setTargetAtTime(87.31, now, 0.8); // F2 minor tension
      this.windFilter.frequency.setTargetAtTime(220, now, 0.8);
    } else {
      this.droneOscA.frequency.setTargetAtTime(65.41, now, 0.8); // C2 serene starry
      this.droneOscB.frequency.setTargetAtTime(98.0, now, 0.8); // G2 fifth
      this.windFilter.frequency.setTargetAtTime(460, now, 0.8);
    }
  }

  private playTempleBell(volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const base = this.atmosphere === "eclipse" ? 110 : this.atmosphere === "starry" ? 130.81 : 146.83;
    const partials = [1.0, 2.01, 2.98, 4.18];

    partials.forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.value = base * mult;

      const amp = (volume / (idx + 1.2)) * 0.42;
      const decay = 3.4 / (idx * 0.55 + 1);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + decay + 0.05);
    });
  }

  private playPluck(freq: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = "triangle";
    osc.frequency.value = freq;
    overtone.type = "sine";
    overtone.frequency.value = freq * 2.0;

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(freq * 4.5, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.2, now + 1.8);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    osc.connect(filter);
    overtone.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 2.5);
    overtone.stop(now + 2.5);
  }

  private startChimeLoop(): void {
    this.stopChimeLoop();
    const scheduleNext = () => {
      if (!this.enabled) return;
      const delay = 2600 + Math.random() * 3400;
      this.chimeTimer = window.setTimeout(() => {
        if (!this.enabled) return;
        const scale = this.scales[this.atmosphere];
        const freq = scale[Math.floor(Math.random() * scale.length)];
        this.playPluck(freq, 0.14);
        scheduleNext();
      }, delay);
    };
    scheduleNext();
  }

  private stopChimeLoop(): void {
    if (this.chimeTimer !== null) {
      window.clearTimeout(this.chimeTimer);
      this.chimeTimer = null;
    }
  }

  public dispose(): void {
    this.stopChimeLoop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
