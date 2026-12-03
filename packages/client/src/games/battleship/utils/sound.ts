const MUTE_KEY = 'one_battleship_muted';

class BattleshipSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore storage failure
    }
    return this.muted;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playPlace(): void {
    this.tone(440, 0.08, 'triangle', 0.07);
    this.tone(587, 0.1, 'triangle', 0.06, 0.05);
  }

  playMiss(): void {
    this.tone(240, 0.12, 'sine', 0.05);
    this.tone(170, 0.16, 'sine', 0.04, 0.06);
  }

  playHit(): void {
    this.tone(140, 0.16, 'sawtooth', 0.1);
    this.tone(95, 0.2, 'square', 0.07, 0.04);
  }

  playSunk(): void {
    this.tone(180, 0.18, 'sawtooth', 0.1);
    this.tone(130, 0.22, 'sawtooth', 0.09, 0.12);
    this.tone(85, 0.35, 'triangle', 0.1, 0.24);
  }

  playWin(): void {
    this.tone(523, 0.14, 'triangle', 0.08, 0);
    this.tone(659, 0.14, 'triangle', 0.08, 0.12);
    this.tone(784, 0.24, 'triangle', 0.1, 0.24);
  }

  playLose(): void {
    this.tone(330, 0.18, 'sine', 0.07, 0);
    this.tone(262, 0.28, 'sine', 0.07, 0.16);
  }
}

export const battleshipSound = new BattleshipSoundEngine();
