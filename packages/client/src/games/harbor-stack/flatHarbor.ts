import {
  BUILDINGS,
  GRID_SIZE,
  canPlaceTier,
  type BuildingTier,
  type CityCell,
  type Load,
} from './campaign.js';
import { tier, type HarborSceneHandle, type Pose } from './harborScene.js';

// Lightweight 2D canvas fallback when WebGL is unavailable.
export function flatHarbor(
  canvas: HTMLCanvasElement,
  playing: boolean,
  grid: readonly CityCell[],
  selectedTier: BuildingTier,
  selectedPlot: number | null,
): HarborSceneHandle {
  const ctx = canvas.getContext('2d');
  function draw(pose: Pose, loads: Load[]) {
    if (!ctx) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const rect = (x: number, y: number, width: number, height: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width, height);
    };
    rect(0, 0, w, h, '#dff5ef');
    rect(0, h * 0.64, w, h * 0.36, '#85cecf');

    if (!playing) {
      const size = Math.min(w, h) * 0.78;
      const cellSize = size / GRID_SIZE;
      const startX = (w - size) / 2;
      const startY = (h - size) / 2;
      rect(startX - 8, startY - 8, size + 16, size + 16, '#d6b27b');
      for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
        const r = Math.floor(i / GRID_SIZE);
        const c = i % GRID_SIZE;
        const x = startX + c * cellSize + 3;
        const y = startY + r * cellSize + 3;
        const s = cellSize - 6;
        const cell = grid[i];
        const valid = canPlaceTier(grid, i, selectedTier);
        rect(x, y, s, s, cell ? BUILDINGS[cell.tier].color : valid ? '#bce8cc' : '#e4e9de');
        if (selectedPlot === i) {
          ctx.strokeStyle = '#e1007a';
          ctx.lineWidth = 3;
          ctx.strokeRect(x, y, s, s);
        }
      }
      return;
    }

    const unit = Math.min(w / 11, h / 7);
    const base = h * 0.74 + pose.count * tier * unit;
    rect(w * 0.1, base, w * 0.8, unit * 0.32, '#d6b27b');
    const spec = BUILDINGS[selectedTier];
    function cargo(x: number, y: number, width: number, id: number) {
      const left = w / 2 + (x - width / 2) * unit;
      const top = base - (y + tier / 2) * unit;
      rect(left, top, width * unit, tier * unit - 1, id % 2 ? spec.roof : spec.color);
      for (let i = 1; i < 9; i++) {
        rect(left + (i * width * unit) / 10, top + 2, 1, tier * unit - 5, '#fff8');
      }
    }
    rect(w / 2 - 4 * unit, base - (pose.count * tier + 3.6) * unit, 0.16 * unit, 4 * unit, '#cf9634');
    rect(w / 2 - 4 * unit, base - (pose.count * tier + 3.6) * unit, 8 * unit, unit * 0.16, '#e8b440');
    if (!pose.released) {
      rect(
        w / 2 + pose.x * unit,
        base - (pose.count * tier + 3.5) * unit,
        2,
        (pose.count * tier + 3.5 - pose.y) * unit,
        '#495e62',
      );
    }
    loads.forEach((load, i) => cargo(load.x, (i + 0.5) * tier, load.width, i));
    cargo(pose.x, pose.y, pose.width, pose.count);
  }
  return {
    draw,
    quarterTurn() {},
    zoomBy() {},
    resetCamera() {},
    triggerLandingFx() {},
    dispose() {},
  };
}
