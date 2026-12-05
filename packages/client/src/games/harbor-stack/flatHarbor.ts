import type { Load } from './campaign.js';
import { tier, type Pose } from './harborScene.js';

// A lightweight side view keeps timing and hit areas usable on devices without WebGL.
export function flatHarbor(canvas: HTMLCanvasElement, playing: boolean, plots: number[]) {
  const ctx = canvas.getContext('2d');
  function draw(pose: Pose, loads: Load[]) {
    if (!ctx) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const rect = (x: number, y: number, width: number, height: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width, height);
    };
    const unit = Math.min(w / 11, h / 7),
      base = h * 0.74 + (playing ? pose.count * tier * unit : 0);
    rect(0, 0, w, h, '#dff5ef');
    rect(0, h * 0.64, w, h * 0.36, '#85cecf');
    for (let i = 0; i < 22; i++)
      rect((i * 97) % w, h * 0.67 + ((i * 19) % (h * 0.3)), 14, 2, '#c1e8df');
    rect(w * 0.1, base, w * 0.8, unit * 0.32, '#d6b27b');
    if (!playing) {
      for (let i = 0; i < 4; i++) {
        const x = w * (0.16 + i * 0.18),
          site = plots.indexOf(i);
        if (site < 0) rect(x, base - 3, w * 0.13, 3, '#8fa086');
        else {
          const height = unit * [1.2, 0.8, 1.8, 1][site];
          rect(x, base - height, w * 0.13, height, '#fff1c9');
          rect(x - 2, base - height - 5, w * 0.13 + 4, 6, '#d57262');
          rect(x + w * 0.04, base - height * 0.72, w * 0.04, 7, '#37798b');
        }
      }
      return;
    }
    const colors = ['#dc497d', '#158b89', '#e8a537', '#4185a0', '#df7652'];
    function cargo(x: number, y: number, width: number, id: number) {
      const left = w / 2 + (x - width / 2) * unit,
        top = base - (y + tier / 2) * unit;
      rect(left, top, width * unit, tier * unit - 1, colors[id % 5]);
      for (let i = 1; i < 9; i++)
        rect(left + (i * width * unit) / 10, top + 2, 1, tier * unit - 5, '#fff8');
    }
    rect(
      w / 2 - 4 * unit,
      base - (pose.count * tier + 3.6) * unit,
      0.16 * unit,
      4 * unit,
      '#cf9634',
    );
    rect(
      w / 2 - 4 * unit,
      base - (pose.count * tier + 3.6) * unit,
      8 * unit,
      unit * 0.16,
      '#e8b440',
    );
    if (!pose.released)
      rect(
        w / 2 + pose.x * unit,
        base - (pose.count * tier + 3.5) * unit,
        2,
        (pose.count * tier + 3.5 - pose.y) * unit,
        '#495e62',
      );
    loads.forEach((load, i) => cargo(load.x, (i + 0.5) * tier, load.width, i));
    cargo(pose.x, pose.y, pose.width, pose.count);
  }
  return { draw, dispose() {} };
}
