let ac: AudioContext | undefined;
export function unlock() {
  try {
    ac ??= new AudioContext();
    void ac.resume().catch(() => {});
  } catch {
    /* audio unavailable */
  }
}
export function sound(kind: string) {
  if (
    !ac ||
    ac.state !== 'running' ||
    localStorage.getItem('royale.mute') === '1'
  )
    return;
  const notes: Record<string, number[]> = {
    deal: [880, 620],
    check: [185, 196],
    call: [1570, 2040],
    raise: [1500, 1900, 2340],
    allin: [75, 50, 1300],
    beat: [58, 64],
    win: [440, 554, 660, 880],
    fold: [380],
    turn: [1046],
    tick: [730],
    throw: [520, 680],
    splat: [240, 140],
    whack: [190, 95, 310],
    twang: [920, 620, 410],
    boom: [120, 75, 52],
    rose: [660, 880, 1175],
  };
  (notes[kind] ?? notes.deal).forEach((f, i) => {
    const ctx = ac!,
      o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime + i * 0.085;
    o.type = kind === 'deal' || kind === 'fold' ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.81, t + 0.13);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.055, t + 0.008);
    g.gain.exponentialRampToValueAtTime(
      0.0001,
      t + (kind === 'win' ? 0.55 : 0.16),
    );
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.65);
  });
}
