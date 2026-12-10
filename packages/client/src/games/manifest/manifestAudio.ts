let ctx: AudioContext | undefined;
export function unlock() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  } catch {}
}
export function cue(event: string) {
  if (
    !ctx ||
    ctx.state !== 'running' ||
    localStorage.getItem('manifest.mute') === '1'
  )
    return;
  const tones: Record<string, number[]> = {
    deal: [820, 630, 910, 700],
    draw: [740, 420],
    one: [210, 316, 420],
    catch: [960, 710, 960],
    four: [78, 49, 64],
    reverse: [360, 540, 360],
    win: [392, 494, 587, 784],
  };
  const notes = tones[event] ?? [630, 370];
  notes.forEach((f, i) => {
    const a = ctx!,
      o = a.createOscillator(),
      g = a.createGain(),
      t = a.currentTime + i * 0.082;
    o.type =
      event === 'four' ? 'sawtooth' : event === 'one' ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.78, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.065, t + 0.012);
    g.gain.exponentialRampToValueAtTime(
      0.0001,
      t + (event === 'win' ? 0.5 : 0.21),
    );
    o.connect(g);
    g.connect(a.destination);
    o.start(t);
    o.stop(t + 0.55);
  });
}
