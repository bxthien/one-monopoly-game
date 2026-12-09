// Synthesized maritime audio for ONE Harbor Race (dice rattle, wave steps, horn, cannon/splash, dock bell, victory).
export function createRaceAudio() {
  let context: AudioContext | undefined;
  let muted = false;

  const unlock = () => {
    if (muted || typeof AudioContext === 'undefined') return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume().catch(() => {});
    } catch {
      /* Audio is optional on devices without audio output. */
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
  }

  function tone(
    freqStart: number,
    freqEnd: number,
    delay: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'triangle',
  ) {
    if (muted || (typeof document !== 'undefined' && document.hidden) || context?.state !== 'running') return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const t = context.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(context.destination);
    osc.start(t);
    osc.stop(t + duration + 0.015);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  return {
    unlock,
    setMuted(value: boolean) {
      muted = value;
      if (!muted) unlock();
    },
    /** Crisp wooden/ivory multi-bounce dice tumble and clack */
    diceRoll() {
      unlock();
      const taps = [
        [0.0, 520, 290, 0.045, 0.09],
        [0.065, 640, 340, 0.04, 0.08],
        [0.125, 480, 260, 0.042, 0.085],
        [0.19, 710, 380, 0.045, 0.09],
        [0.26, 560, 220, 0.055, 0.11],
        [0.34, 420, 180, 0.075, 0.13],
      ] as const;
      for (const [d, f1, f2, dur, vol] of taps) {
        tone(f1, f2, d, dur, vol, 'triangle');
      }
    },
    /** Final dice reveal ping (brighter chime on 1 or 6) */
    diceReveal(isBonus: boolean) {
      unlock();
      if (isBonus) {
        tone(587.33, 587.33, 0, 0.16, 0.08, 'sine');
        tone(880.0, 880.0, 0.07, 0.24, 0.09, 'sine');
      } else {
        tone(440, 466, 0, 0.14, 0.065, 'sine');
      }
    },
    /** Soft water-hop pop per sailing step */
    step(stepIndex = 0) {
      const pitch = 320 + Math.min(stepIndex, 6) * 28;
      tone(pitch, pitch * 1.18, 0, 0.07, 0.045, 'sine');
    },
    /** Maritime harbor launch horn */
    launch() {
      tone(155.6, 158, 0, 0.36, 0.065, 'triangle');
      tone(233.1, 236, 0.02, 0.38, 0.06, 'triangle');
    },
    /** Dramatic knockout boom + splash */
    capture() {
      tone(175, 42, 0, 0.32, 0.2, 'sawtooth');
      tone(120, 38, 0.04, 0.36, 0.16, 'sine');
      tone(680, 240, 0.12, 0.22, 0.08, 'triangle');
    },
    /** Harbor bell chime when settling into a finish pier slot */
    dock() {
      [523.25, 659.25, 783.99].forEach((f, i) => tone(f, f, i * 0.09, 0.38, 0.085, 'sine'));
    },
    /** Victory fanfare */
    victory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, f, i * 0.11, 0.5, 0.095, 'triangle'));
    },
    dispose() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      }
      if (context) void context.close().catch(() => {});
      context = undefined;
    },
  };
}
