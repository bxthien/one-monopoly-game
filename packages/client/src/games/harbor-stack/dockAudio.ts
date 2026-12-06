// Short mechanical transients are synthesized locally so the dock also sounds the same offline.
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
    const oscillator = context.createOscillator(),
      envelope = context.createGain();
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
  return {
    wake,
    release() {
      strike(730, 230, 0, 0.09, 0.045, 'triangle');
    },
    landed(perfect: boolean) {
      strike(155, 48, 0, 0.23, 0.18, 'sine');
      strike(627, 355, 0.016, 0.14, 0.052, 'triangle');
      if (perfect) strike(1108, 1095, 0.09, 0.24, 0.05, 'sine');
    },
    arrive() {
      [440, 554, 659].forEach((note, i) => strike(note, note, i * 0.12, 0.48, 0.08, 'sine'));
    },
    dispose() {
      if (context) void context.close().catch(() => {});
      context = undefined;
    },
  };
}
