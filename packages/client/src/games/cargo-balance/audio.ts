import type { CargoEvent, CargoSnapshot } from './spec.js';

/** A small sound bank driven by physical contact and ship motion. */
export class CargoAudio {
  private context?: AudioContext;
  private output?: GainNode;
  private noise?: AudioBuffer;
  private enabled = true;
  private nextCreak = 0;
  private nextImpact = 0;

  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.context) {
        const ctx = new AudioContext();
        this.context = ctx;
        this.output = ctx.createGain();
        this.output.gain.value = 0.64;
        this.output.connect(ctx.destination);
        this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.75), ctx.sampleRate);
        const samples = this.noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {
      // The game also runs in browsers without audio output.
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (this.output && this.context) {
      this.output.gain.setTargetAtTime(enabled ? 0.64 : 0, this.context.currentTime, 0.015);
    }
  }

  private note(
    hz: number,
    endHz: number,
    duration: number,
    volume: number,
    shape: OscillatorType,
    delay = 0,
  ) {
    const ctx = this.context!;
    const at = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(hz, at);
    oscillator.frequency.exponentialRampToValueAtTime(endHz, at + duration);
    const gain = this.envelope(at, duration, volume);
    oscillator.connect(gain);
    oscillator.start(at);
    oscillator.stop(at + duration);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  }

  private envelope(at: number, duration: number, peak: number) {
    const gain = this.context!.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    gain.connect(this.output!);
    return gain;
  }

  private rush(duration: number, frequency: number, endHz: number, volume: number) {
    const ctx = this.context!;
    const at = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noise!;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(frequency, at);
    filter.frequency.exponentialRampToValueAtTime(endHz, at + duration);
    const gain = this.envelope(at, duration, volume);
    source.connect(filter).connect(gain);
    source.start(at);
    source.stop(at + duration);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  update(state: CargoSnapshot, events: readonly CargoEvent[]) {
    if (!this.enabled || this.context?.state !== 'running') return;
    const now = this.context.currentTime;
    for (const event of events) {
      switch (event.kind) {
        case 'drop':
          this.note(1150, 390, 0.065, 0.075, 'triangle');
          this.note(730, 230, 0.07, 0.065, 'triangle', 0.06);
          break;
        case 'impact': {
          if (now < this.nextImpact) break;
          this.nextImpact = now + 0.12;
          const force = Math.min(1, Math.max(0.07, (event.speed ?? 1) / 6));
          this.note(125, 43, 0.32, 0.32 * force, 'sine');
          this.note(419, 302, 0.16, 0.1 * force, 'triangle');
          this.rush(0.12, 1300, 190, 0.14 * force);
          break;
        }
        case 'splash':
          this.rush(0.7, 3100, 180, 0.31);
          this.note(91, 39, 0.22, 0.2, 'sine');
          break;
        case 'capsize':
          this.note(97, 91, 1.15, 0.15, 'sawtooth');
          this.note(146, 137, 1.16, 0.1, 'triangle');
          break;
        case 'trim': {
          const tonic = 392 * 2 ** (Math.min(state.streak, 6) / 12);
          for (const [index, ratio] of [1, 1.25, 1.5].entries()) {
            this.note(tonic * ratio, tonic * ratio, 0.35, 0.09, 'sine', index * 0.09);
          }
          break;
        }
      }
    }
    if (state.phase !== 'over' && Math.abs(state.roll) > 13 && now >= this.nextCreak) {
      this.nextCreak = now + 2.7;
      this.note(69, 103, 0.34, 0.055, 'sawtooth');
      this.note(118, 85, 0.42, 0.045, 'triangle', 0.16);
    }
  }

  dispose() {
    if (this.context) void this.context.close().catch(() => {});
    this.output = undefined;
    this.noise = undefined;
    this.context = undefined;
    this.nextCreak = this.nextImpact = 0;
  }
}
