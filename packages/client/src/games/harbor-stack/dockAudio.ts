// Short mechanical & maritime transients synthesized locally so the dock sounds crisp offline.
export function dockAudio() {
  let context: AudioContext | undefined;
  function wake() {
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume().catch(() => {});
    } catch {
      /* Audio is optional on devices that restrict playback. */
    }
  }
  function strike(
    frequency: number,
    end: number,
    delay: number,
    duration: number,
    volume: number,
    type: OscillatorType,
  ) {
    if (context?.state !== 'running') return;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const time = context.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, time);
    oscillator.frequency.exponentialRampToValueAtTime(end, time + duration);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + 0.007);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    oscillator.connect(envelope).connect(context.destination);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.01);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
  }
  const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
  return {
    wake,
    release() {
      strike(730, 230, 0, 0.09, 0.045, 'triangle');
    },
    landed(perfect: boolean, streak = 1, golden = false) {
      // Solid heavy steel thud
      strike(148, 44, 0, 0.24, 0.19, 'sine');
      strike(580, 310, 0.015, 0.13, 0.055, 'triangle');
      if (perfect) {
        const note = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, streak - 1))];
        strike(note, note * 1.01, 0.06, 0.28, 0.075, 'sine');
        if (streak >= 3) {
          strike(note * 1.25, note * 1.26, 0.12, 0.3, 0.055, 'triangle');
        }
      }
      if (golden) {
        strike(880, 1320, 0.08, 0.32, 0.065, 'sine');
      }
    },
    miss() {
      strike(240, 82, 0, 0.26, 0.11, 'sawtooth');
      strike(140, 58, 0.14, 0.3, 0.1, 'triangle');
    },
    horn() {
      strike(146.83, 146.83, 0, .56, .065, 'triangle');
      strike(220, 220, .035, .59, .04, 'triangle');
    },
    arrive() {
      [440, 554.37, 659.25, 880].forEach((note, i) =>
        strike(note, note, i * 0.1, 0.45, 0.075, 'sine'),
      );
    },
    dispose() {
      if (context) void context.close().catch(() => {});
      context = undefined;
    },
  };
}
