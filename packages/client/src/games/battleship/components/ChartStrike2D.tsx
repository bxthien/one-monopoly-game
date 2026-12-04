import React, { useLayoutEffect, useRef } from 'react';
import { getShipCells, type Coord } from '@one-games/battleship-shared';
import {
  STRIKE_DURATION_MS,
  STRIKE_FLIGHT_MS,
  strikeProgress,
  type ChartStrike,
} from './shotPresentation.js';

const TAU = 2 * Math.PI;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  rotation = 0,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

function ring(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  width: number,
  flatten = 1,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * flatten, 0, 0, TAU);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function polygon(ctx: CanvasRenderingContext2D, points: number[][], color: string, outline?: string) {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.027;
    ctx.stroke();
  }
}

function target(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  ctx.lineWidth = 0.047;
  ctx.strokeStyle = color;
  for (let i = 0; i < 4; i++) {
    const angle = (i * TAU) / 4;
    ctx.beginPath();
    ctx.arc(x, y, radius, angle + 0.12, angle + TAU / 4 - 0.12);
    ctx.stroke();
  }
}

function flight(ctx: CanvasRenderingContext2D, strike: ChartStrike, size: number, progress: number) {
  const x = strike.col + 0.5,
    y = strike.row + 0.5;
  const t = progress * 0.22 + progress * progress * 0.78;
  const fromX = (x < size / 2 ? 1 : -1) * Math.min(2.1, size * 0.18);
  const fromY = -Math.min(2.35, y - 0.12);
  const arc = 0.25 * Math.sin(progress * Math.PI);
  const px = x + (1 - t) * fromX,
    py = y + (1 - t) * fromY - arc;
  target(ctx, x, y, 0.36 + 0.09 * (1 - progress), '#ffcb81');
  ellipse(ctx, x, y, 0.11 + 0.11 * progress, 0.052 + 0.03 * progress, '#0f3c4f5c');
  // The toy is drawn from its nose. The nose meets the middle of the chosen cell.
  ctx.save();
  ctx.translate(px, py);
  const heading = Math.atan2(-fromY, -fromX) - Math.PI / 2;
  ctx.rotate(heading);
  const scale = 1.42 - 0.54 * t;
  ctx.scale(scale, scale);
  for (let i = 3; i >= 1; i--) {
    const plume = 0.075 + i * 0.024;
    ellipse(
      ctx,
      0.033 * Math.sin(i * 6 + progress * 9),
      -0.99 - i * 0.17,
      plume,
      plume * 1.28,
      `rgba(202,230,224,${0.29 - i * 0.047})`,
    );
  }
  polygon(
    ctx,
    [
      [-0.105, -0.78],
      [0.105, -0.78],
      [0.067, -1.04],
      [0, -1.44 + 0.09 * Math.sin(progress * 20)],
      [-0.062, -1.01],
    ],
    '#ff8957',
  );
  polygon(
    ctx,
    [
      [-0.06, -0.77],
      [0.06, -0.77],
      [0, -1.16],
    ],
    '#fff2a1',
  );
  polygon(
    ctx,
    [
      [-0.09, -0.55],
      [-0.25, -0.89],
      [-0.105, -0.85],
      [0.1, -0.85],
      [0.24, -0.89],
      [0.085, -0.54],
    ],
    '#54c9c4',
    '#224f63',
  );
  const body = ctx.createLinearGradient(-0.15, 0, 0.15, 0);
  body.addColorStop(0, '#9d3945');
  body.addColorStop(0.36, '#ff8a71');
  body.addColorStop(0.65, '#ff594f');
  body.addColorStop(1, '#a93645');
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(0.17, -0.14, 0.14, -0.42);
  ctx.lineTo(0.105, -0.77);
  ctx.quadraticCurveTo(0, -0.84, -0.105, -0.77);
  ctx.lineTo(-0.14, -0.42);
  ctx.quadraticCurveTo(-0.17, -0.14, 0, 0);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 0.026;
  ctx.strokeStyle = '#41364a';
  ctx.stroke();
  polygon(
    ctx,
    [
      [-0.134, -0.42],
      [0.134, -0.47],
      [0.13, -0.57],
      [-0.129, -0.52],
    ],
    '#fff0cc',
  );
  ellipse(ctx, -0.035, -0.27, 0.045, 0.061, '#275365');
  ellipse(ctx, -0.041, -0.28, 0.017, 0.027, '#b6f4ec');
  ctx.restore();
}

function splash(ctx: CanvasRenderingContext2D, x: number, y: number, p: number) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1 - p) * 2.1);
  ring(ctx, x, y, 0.15 + p * 0.88, '#dbfcf5', 0.05 * (1 - p) + 0.012, 0.72);
  if (p > 0.11) ring(ctx, x, y, 0.085 + (p - 0.11) * 0.68, '#6cd0dc', 0.035, 0.72);
  for (let i = 0; i < 11; i++) {
    const a = (TAU * i) / 11 + 0.2,
      distance = (0.22 + (i % 3) * 0.1) * Math.sin((p * Math.PI) / 2) + p * 0.42;
    const jump = Math.sin(p * Math.PI) * (0.23 + (i % 4) * 0.055);
    const radius = (1 - p) * 0.063 + 0.012;
    ellipse(
      ctx,
      x + Math.cos(a) * distance,
      y + Math.sin(a) * distance * 0.66 - jump,
      radius,
      radius * (1.3 + 0.75 * Math.sin(p * Math.PI)),
      i % 3 === 0 ? '#fafff6' : '#a4eeef',
      a + 0.35,
    );
  }
  if (p < 0.3) ellipse(ctx, x, y - 0.04, 0.18 * (1 - p / 0.3), 0.12 * (1 - p / 0.3), '#fffdee');
  ctx.restore();
}

function burst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  p: number,
  scale: number,
  seed: number,
) {
  if (p < 0 || p >= 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const fade = clamp((1 - p) * 2.3);
  ctx.globalAlpha = fade;
  if (p < 0.66) ring(ctx, 0, 0, 0.16 + p * 1.17, '#ffd180', 0.055 * (1 - p) + 0.01, 0.82);
  for (let i = 0; i < 7; i++) {
    const a = (TAU * i) / 7 + seed,
      reach = 0.13 + 0.41 * p,
      rise = 0.38 * p * p;
    const radius = (0.145 + 0.145 * Math.sin(p * Math.PI)) * (1 - p * 0.44);
    ellipse(
      ctx,
      Math.cos(a) * reach,
      Math.sin(a) * reach * 0.72 - rise,
      radius,
      radius * (1 + p * 0.18),
      p < 0.4 ? '#fe804c' : p < 0.67 ? '#c87d68' : '#8196a0',
    );
  }
  if (p < 0.67) {
    const core = (1 - p / 0.67) * 0.36 + 0.08;
    const points = Array.from({ length: 14 }, (_, i) => {
      const a = (i * Math.PI) / 7 + seed,
        r = core * (i % 2 === 0 ? 1.27 : 0.55);
      return [Math.cos(a) * r, Math.sin(a) * r - 0.14 * p];
    });
    polygon(ctx, points, '#ffdf70');
    ellipse(ctx, -core * 0.12, -core * 0.13, core * 0.38, core * 0.44, '#fff8cf');
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = (TAU * i) / 7 + seed * 0.97,
      distance = 0.28 + p * 0.72,
      trail = distance + 0.17 * (1 - p);
    ctx.strokeStyle = i % 2 ? '#ffe9a2' : '#ff9363';
    ctx.lineWidth = 0.039 * (1 - p) + 0.013;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * distance, Math.sin(a) * distance * 0.8 - 0.15 * p);
    ctx.lineTo(Math.cos(a) * trail, Math.sin(a) * trail * 0.8 - 0.15 * p);
    ctx.stroke();
  }
  ctx.restore();
}

function affectedCells(strike: ChartStrike): Coord[] {
  if (strike.outcome !== 'sunk' || !strike.ship) return [strike];
  const cells = getShipCells(strike.ship.origin, strike.ship.length, strike.ship.orientation);
  const distance = (c: Coord) => Math.abs(c.row - strike.row) + Math.abs(c.col - strike.col);
  return cells.sort((a, b) => distance(a) - distance(b));
}

export function ChartStrike2D({ strike, size }: { strike: ChartStrike; size: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const element = canvas.current,
      ctx = element?.getContext('2d');
    if (!element || !ctx) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cells = affectedCells(strike);
    let frame = 0,
      timer = 0;
    function cancel() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    }
    const draw = () => {
      cancel();
      const width = element.clientWidth,
        height = element.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.max(1, Math.round(width * ratio)),
        ph = Math.max(1, Math.round(height * ratio));
      if (element.width !== pw || element.height !== ph) {
        element.width = pw;
        element.height = ph;
      }
      ctx.setTransform(pw / size, 0, 0, ph / size, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const now = performance.now(),
        { phase, progress } = strikeProgress(strike, now);
      element.dataset.phase = phase;
      const x = strike.col + 0.5,
        y = strike.row + 0.5;
      if (phase === 'done') return;
      if (phase === 'waiting') {
        timer = window.setTimeout(draw, Math.ceil(strike.startedAt - now) + 1);
        return;
      }
      if (media.matches) {
        if (phase === 'flight') target(ctx, x, y, 0.38, '#ffe6a8');
        else if (strike.outcome === 'miss') ring(ctx, x, y, 0.39, '#a7edef', 0.057);
        else cells.forEach((c) => target(ctx, c.col + 0.5, c.row + 0.5, 0.37, '#fca27c'));
        const boundary = strike.startedAt + (phase === 'flight' ? STRIKE_FLIGHT_MS : STRIKE_DURATION_MS);
        timer = window.setTimeout(draw, Math.max(1, Math.ceil(boundary - now) + 1));
        return;
      }
      if (phase === 'flight') flight(ctx, strike, size, progress);
      else if (strike.outcome === 'miss') splash(ctx, x, y, progress);
      else
        cells.forEach((cell, index) => {
          const delay = cells.length === 1 ? 0 : (index * 0.34) / (cells.length - 1);
          const local = (progress - delay) / (1 - delay);
          burst(
            ctx,
            cell.col + 0.5,
            cell.row + 0.5,
            local,
            strike.outcome === 'sunk' ? 1.26 : 0.89,
            0.7 + index * 0.81,
          );
        });
      frame = requestAnimationFrame(draw);
    };
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    media.addEventListener('change', draw);
    draw();
    return () => {
      cancel();
      observer.disconnect();
      media.removeEventListener('change', draw);
    };
  }, [size, strike]);
  return (
    <canvas
      ref={canvas}
      data-testid="bs-strike-2d"
      data-outcome={strike.outcome}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 30,
      }}
    />
  );
}
