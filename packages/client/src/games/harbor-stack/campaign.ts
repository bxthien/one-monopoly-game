export const berths = [
  { target: 8, speed: 1.2, residents: 40, narrow: false },
  { target: 10, speed: 1.48, residents: 0, narrow: false },
  { target: 12, speed: 1.48, residents: 60, narrow: true },
  { target: 14, speed: 1.74, residents: 0, narrow: true },
] as const;

export interface Progress {
  plots: number[];
  pending: boolean;
  best: number[];
}
export interface Load {
  x: number;
  width: number;
}
export const saveKey = 'one.harbor-stack.v1';
export const emptyPort = (): Progress => ({ plots: [], pending: false, best: [0, 0, 0, 0] });

export function readPort(): Progress {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey) || 'null');
    if (
      !data ||
      !Array.isArray(data.plots) ||
      data.plots.length > berths.length ||
      new Set(data.plots).size !== data.plots.length ||
      !data.plots.every((n: number) => Number.isInteger(n) && n >= 0 && n < 4)
    )
      return emptyPort();
    return {
      plots: data.plots,
      pending: data.pending === true && data.plots.length < 4,
      best: berths.map((b, i) =>
        Number.isInteger(data.best?.[i]) ? Math.max(0, Math.min(b.target, data.best[i])) : 0,
      ),
    };
  } catch {
    return emptyPort();
  }
}

export function loadWidth(stage: number, count: number) {
  return berths[stage].narrow && count % 3 === 2 ? 1.85 : 2.5;
}

export function land(x: number, width: number, below: Load): Load | null {
  const overlap =
    Math.min(x + width / 2, below.x + below.width / 2) -
    Math.max(x - width / 2, below.x - below.width / 2);
  if (overlap < width * 0.57) return null;
  return { width, x: Math.abs(x - below.x) <= 0.2 ? below.x : x };
}
