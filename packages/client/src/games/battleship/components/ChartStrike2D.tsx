import React, { useLayoutEffect, useRef } from 'react';
import { getShipCells, type AircraftType, type Coord } from '@one-games/battleship-shared';
import { aircraftArt } from './aircraftArt.js';
import { drawOctopusStrike, drawPirateStrike } from './chartSpecialStrikes.js';
import {
  hullBurstProgress,
  strikeTiming,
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
  color: string | CanvasGradient,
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

function missileFlight(ctx: CanvasRenderingContext2D, strike: ChartStrike, size: number, progress: number) {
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

function crossChart(x: number, size: number) {
  return x < size / 2 ? -1 : 1;
}

function paintBomb(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  polygon(ctx, [[-0.16, -0.1], [-0.065, -0.055], [-0.065, 0.055], [-0.16, 0.1]], '#c24b49', '#3f4250');
  const body = ctx.createLinearGradient(0, -0.1, 0, 0.1);
  body.addColorStop(0, '#9bcbd0');
  body.addColorStop(0.38, '#367e88');
  body.addColorStop(1, '#214c59');
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.16, 0.096, 0, 0, TAU);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = '#182a37';
  ctx.lineWidth = 0.02;
  ctx.stroke();
  polygon(ctx, [[0.025, -0.094], [0.077, -0.084], [0.077, 0.084], [0.025, 0.094]], '#fff0c6');
  polygon(ctx, [[-0.065, -0.088], [-0.045, -0.093], [-0.045, 0.093], [-0.065, 0.088]], '#e75b44');
  ctx.restore();
}

const planePaths = new Map<AircraftType, { path: Path2D; fill: string }[]>();

function paintPlane(ctx: CanvasRenderingContext2D, aircraft: AircraftType) {
  let layers = planePaths.get(aircraft);
  if (!layers) {
    layers = aircraftArt[aircraft].map(({ d, fill }) => ({ path: new Path2D(d), fill }));
    planePaths.set(aircraft, layers);
  }
  ctx.save();
  ctx.scale(1 / 118, 1 / 118);
  for (const layer of layers) {
    ctx.fillStyle = layer.fill;
    ctx.fill(layer.path);
  }
  ctx.restore();
}

const planeBank: Record<AircraftType, number> = { 'b-52': 0.038, 'su-30': 0.11, 'mig-21': 0.154 };

function planeFlight(
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number, aircraft: AircraftType,
  phase: 'flight' | 'impact' = 'flight',
) {
  const departure = phase === 'impact' ? clamp(p / 0.54) : 0;
  if (departure >= 1) return;

  const step = phase === 'flight' ? p : 1;
  const direction = crossChart(x, size);
  const rise = y < 1.95 ? 1.02 : -1.02;
  const release = 0.39;
  const releaseX = x - direction * 0.63;
  const planeX = releaseX + direction * ((step - release) * 4.25 + departure * 1.77);
  const planeY = y + rise + Math.sin(step * TAU) * 0.075 + Math.sign(rise) * departure * 0.24;
  const latchOffset = Math.sign(rise) * 0.28;
  const releaseHeight = rise + Math.sin(release * TAU) * 0.075 - latchOffset;
  const drop = clamp((step - release) / (1 - release));

  if (phase === 'flight') {
    target(ctx, x, y, 0.38 + 0.07 * (1 - step), '#ffc58a');
    if (step >= release) {
      const bx = releaseX + (x - releaseX) * drop;
      const by = y + releaseHeight * (1 - drop ** 2);
      for (let i = 1; i <= 3; i++) {
        const back = Math.max(0, drop - i * 0.077);
        ellipse(
          ctx, releaseX + (x - releaseX) * back, y + releaseHeight * (1 - back ** 2),
          0.07 - i * 0.012, 0.046, `rgba(245,224,179,${0.29 - i * 0.049})`,
        );
      }
      paintBomb(ctx, bx, by, Math.atan2(y - by, x - bx));
    }
  }

  ctx.save();
  ctx.translate(planeX, planeY);
  ctx.scale(direction * 1.14, 0.97 - 0.15 * departure);
  ctx.rotate(planeBank[aircraft] * Math.sin(step * TAU) - Math.sign(rise) * 0.18 * departure);
  ctx.globalAlpha *= 1 - departure ** 2.4;
  const exhaust = aircraft === 'mig-21' ? [0] : aircraft === 'su-30' ? [-0.128, 0.128] : [-0.35, 0.35];
  for (const offset of exhaust) {
    for (let i = 1; i <= 4; i++) {
      ellipse(
        ctx, -0.67 - 0.16 * i, offset - 0.023 * Math.sin(i + step * 13),
        0.061 + i * 0.016, 0.025 + i * 0.015, `rgba(195,233,230,${0.26 - 0.049 * i})`,
      );
    }
  }
  paintPlane(ctx, aircraft);
  ctx.restore();

  if (phase === 'flight' && step < release) {
    paintBomb(ctx, planeX, planeY - latchOffset, direction > 0 ? 0 : Math.PI);
  }
}

function paintIceberg(ctx: CanvasRenderingContext2D) {
  polygon(ctx, [
    [-0.61, 0.1], [-0.36, -0.3], [-0.15, -0.19], [0.17, -0.68], [0.41, -0.32],
    [0.63, -0.12], [0.56, 0.071], [0.22, 0.14], [-0.21, 0.16],
  ], '#a9e9ed', '#268396');
  polygon(ctx, [[-0.61, 0.1], [-0.36, -0.30], [-0.15, -0.19], [-0.29, 0.01]], '#e9fcf0');
  polygon(ctx, [[-0.29, 0.01], [-0.15, -0.19], [0.17, -0.68], [0.08, 0.027]], '#e8fdff');
  polygon(ctx, [[0.08, 0.027], [0.17, -0.68], [0.41, -0.32], [0.34, 0.041]], '#81cadc');
  polygon(ctx, [[0.34, 0.041], [0.41, -0.32], [0.63, -0.12], [0.56, 0.071]], '#c2efd9');
  polygon(ctx, [
    [-0.61, 0.1], [-0.29, 0.01], [0.08, 0.027], [0.34, 0.041],
    [0.56, 0.071], [0.22, 0.14], [-0.21, 0.16],
  ], '#50a8be');
  polygon(ctx, [[-0.33, -0.15], [-0.13, -0.17], [-0.24, -0.056]], '#b3dbe3');
}

function icebergFlight(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number) {
  const direction = crossChart(x, size);
  const px = x - direction * (1 - p) * 2.2;
  const py = y + (1 - p) * (y < size / 2 ? 0.44 : -0.44);
  target(ctx, x, y, 0.39, '#c6f3e7');
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate((1 - p) * direction * 0.1);
  ellipse(ctx, -direction * 0.23, 0.06, 1.08, 0.218, '#abdbe83b');
  ring(ctx, -direction * 0.25, 0.061, 0.72 + p * 0.16, '#c8f4e3', 0.028, 0.22);
  paintIceberg(ctx);
  ctx.restore();
}

function icebergAftermath(ctx: CanvasRenderingContext2D, strike: ChartStrike, x: number, y: number, p: number) {
  if (strike.outcome === 'miss') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 0.7, y - 0.75, 1.4, 0.9);
    ctx.clip();
    ctx.translate(x, y + 0.83 * p);
    ctx.globalAlpha = clamp(1 - p);
    paintIceberg(ctx);
    ctx.restore();
    return;
  }

  if (p < 0.24) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 1 - p / 0.24;
    paintIceberg(ctx);
    ctx.beginPath();
    ctx.moveTo(0.17, -0.61);
    ctx.lineTo(0.097, -0.39);
    ctx.lineTo(0.213, -0.25);
    ctx.lineTo(0.074, -0.12);
    ctx.lineTo(0.124, 0.105);
    ctx.moveTo(0.213, -0.25);
    ctx.lineTo(0.337, -0.206);
    ctx.lineTo(0.419, -0.274);
    ctx.strokeStyle = '#316c87';
    ctx.lineWidth = 0.024;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = clamp(1 - p * 1.43);
  for (let i = 0; i < 7; i++) {
    const angle = (TAU * i) / 7;
    const distance = 0.19 + (0.55 + 0.1 * (i % 3)) * p;
    const lift = Math.sin(p * Math.PI) * (0.36 + (i % 3) * 0.12);
    const shard = (1 - p * 0.55) * (0.16 + 0.05 * (i % 3));
    ctx.save();
    ctx.translate(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance * 0.8 - lift);
    ctx.rotate(angle + p * 2.1);
    polygon(ctx, [[-shard * 0.75, 0], [0, -shard * 1.15], [shard * 0.58, -shard * 0.17], [shard * 0.3, shard * 0.56]],
      ['#d7fff6', '#89d4e4', '#b7edf0'][i % 3], '#448c9d');
    ctx.restore();
  }
  ctx.restore();
}

function drawWave(ctx: CanvasRenderingContext2D, strength: number, phase: number) {
  const turquoise = ctx.createLinearGradient(0, -0.67, 0, 0.34);
  turquoise.addColorStop(0, '#c3f6e6');
  turquoise.addColorStop(0.34, '#52cdbb');
  turquoise.addColorStop(0.7, '#1a9fae');
  turquoise.addColorStop(1, '#176982');
  ctx.save();
  ctx.scale(1, strength);
  ctx.beginPath();
  ctx.moveTo(-1.35, 0.29);
  ctx.bezierCurveTo(-1.09, 0.03, -0.66, 0.21, -0.49, -0.04);
  ctx.bezierCurveTo(-0.2, -0.45, -0.13, -0.69, 0.22, -0.61);
  ctx.bezierCurveTo(0.41, -0.57, 0.39, -0.38, 0.24, -0.34);
  ctx.bezierCurveTo(0.19, -0.53, -0.04, -0.36, 0.01, -0.24);
  ctx.bezierCurveTo(0.18, 0.015, 0.05, 0.2, 0.32, 0.27);
  ctx.bezierCurveTo(-0.06, 0.47, -0.68, 0.41, -1.35, 0.29);
  ctx.fillStyle = turquoise;
  ctx.fill();
  ctx.lineWidth = 0.035;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d2faee';
  ctx.beginPath();
  ctx.moveTo(-0.8, 0.145);
  ctx.bezierCurveTo(-0.3, 0.135, -0.33, -0.51, 0.048, -0.603);
  ctx.bezierCurveTo(0.295, -0.681, 0.466, -0.498, 0.259, -0.37);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    ellipse(ctx, -0.13 - i * 0.185, 0.345 - (i % 3) * 0.077,
      0.045 + 0.034 * Math.sin(phase * 10 + i), 0.021, '#e0fff4');
  }
  for (let i = 0; i < 4; i++) {
    ellipse(ctx, 0.36 + (i % 2) * 0.112, -0.49 - i * 0.092 + Math.sin(phase * 9 + i) * 0.052,
      0.039 - i * 0.004, 0.021, '#beeae8', 0.6);
  }
  ctx.restore();
}

function tsunamiFlight(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number) {
  const direction = crossChart(x, size);
  target(ctx, x, y, 0.39, '#b9f3eb');
  ctx.save();
  ctx.translate(x - direction * (1 - p) * 2.35, y);
  ctx.scale(direction, 1);
  ellipse(ctx, -0.31, 0.25, 0.92, 0.21, '#69cfcb49');
  drawWave(ctx, 0.76 + p * 0.49, p);
  ctx.restore();
}

function waveAftermath(ctx: CanvasRenderingContext2D, x: number, y: number, direction: number, p: number) {
  if (p > 0.65) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  ctx.globalAlpha = clamp(1 - p * 1.55);
  drawWave(ctx, Math.max(0.12, 1.25 - p * 2.15), p + 1);
  ctx.restore();
}

function paintOrca(ctx: CanvasRenderingContext2D) {
  polygon(ctx, [[-1.04, -0.04], [-1.19, -0.19], [-1.48, -0.31], [-1.37, -0.06],
    [-1.44, 0.13], [-1.25, 0.098], [-1.01, 0.061]], '#1c3546', '#0a1f2b');
  ctx.beginPath();
  ctx.moveTo(-0.87, -0.07);
  ctx.quadraticCurveTo(-0.66, -0.28, -0.72, -0.56);
  ctx.quadraticCurveTo(-0.5, -0.54, -0.43, -0.18);
  ctx.closePath();
  ctx.fillStyle = '#243a50';
  ctx.fill();
  const back = ctx.createLinearGradient(0, -0.29, 0, 0.3);
  back.addColorStop(0, '#527883');
  back.addColorStop(0.26, '#253b4e');
  back.addColorStop(0.83, '#101f2b');
  back.addColorStop(1, '#1a3546');
  ctx.beginPath();
  ctx.moveTo(-1.15, 0.015);
  ctx.bezierCurveTo(-0.94, -0.145, -0.73, -0.3, -0.35, -0.271);
  ctx.bezierCurveTo(-0.1, -0.259, 0.025, -0.159, 0, 0.01);
  ctx.bezierCurveTo(-0.055, 0.19, -0.36, 0.28, -0.66, 0.175);
  ctx.quadraticCurveTo(-0.88, 0.14, -1.15, 0.015);
  ctx.fillStyle = back;
  ctx.fill();
  ctx.strokeStyle = '#0c2635';
  ctx.lineWidth = 0.023;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.97, 0.103);
  ctx.quadraticCurveTo(-0.36, 0.08, -0.035, 0.037);
  ctx.bezierCurveTo(-0.09, 0.206, -0.397, 0.245, -0.67, 0.174);
  ctx.closePath();
  ctx.fillStyle = '#e1f6ee';
  ctx.fill();
  ellipse(ctx, -0.314, -0.073, 0.145, 0.06, '#e7f7eb', -0.18);
  ellipse(ctx, -0.154, -0.084, 0.027, 0.019, '#07121e');
  ellipse(ctx, -0.145, -0.088, 0.007, 0.006, '#ffffff');
  ctx.beginPath();
  ctx.moveTo(-0.389, 0.092);
  ctx.quadraticCurveTo(-0.32, 0.259, -0.555, 0.393);
  ctx.quadraticCurveTo(-0.665, 0.39, -0.65, 0.293);
  ctx.quadraticCurveTo(-0.638, 0.166, -0.55, 0.085);
  ctx.fillStyle = '#28475a';
  ctx.fill();
}

function orcaFlight(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number) {
  const direction = crossChart(x, size);
  const launchX = x - direction * 2.44;
  const px = launchX + direction * p * 2.44;
  const air = Math.sin(Math.PI * p);
  const py = y - Math.min(1.12, y - 0.15) * air;
  target(ctx, x, y, 0.39, '#b3eef1');
  ellipse(ctx, px, y, 0.22 + 0.18 * air, 0.068, `rgba(11,49,63,${0.53 - 0.25 * air})`);
  if (p < 0.52) splash(ctx, launchX, y, Math.min(0.95, p / 0.57));
  for (let i = 1; i <= 6; i++) {
    const t = clamp(p - i * 0.037);
    const lift = Math.sin(Math.PI * t);
    const dx = launchX + direction * (t * 2.44 - (0.35 + i * 0.06));
    const dy = y - Math.min(1.07, y - 0.14) * lift + 0.12 + 0.061 * i;
    ellipse(ctx, dx, dy, 0.034 + i * 0.004, 0.018 + i * 0.004,
      `rgba(193,244,238,${0.7 - i * 0.08})`, 0.35 * direction);
  }
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(direction, 1);
  ctx.rotate(-Math.cos(Math.PI * p) * 0.58);
  paintOrca(ctx);
  ctx.restore();
}

const smoothPhase = (start: number, end: number, progress: number) => {
  const p = clamp((progress - start) / (end - start));
  return p * p * (3 - 2 * p);
};

function sharkBoil(ctx: CanvasRenderingContext2D, x: number, y: number, p: number, strength: number) {
  ctx.save();
  ctx.translate(x, y);
  const spread = 0.41 + strength * 0.2;
  const shade = ctx.createRadialGradient(0, 0, 0.035, 0, 0, spread);
  shade.addColorStop(0, '#051a2dd9');
  shade.addColorStop(0.71, '#0a2c439c');
  shade.addColorStop(1, '#0a2c4300');
  ellipse(ctx, 0, 0, spread, spread * 0.87, shade);
  for (let i = 0; i < 3; i++) {
    const pulse = (p * 2.4 + i / 3) % 1;
    ctx.globalAlpha = (1 - pulse) * (0.48 + strength * 0.27);
    ring(ctx, 0, 0, 0.16 + pulse * (0.38 + strength * 0.22), '#8debde', 0.022, 0.78);
  }
  for (let i = 0; i < 12; i++) {
    const foam = (p * 3.4 + (i % 3) * 0.32) % 1;
    const angle = i * TAU / 12 + p * 0.31;
    const radius = 0.17 + foam * (0.38 + strength * 0.16);
    const size = (0.013 + foam * 0.037) * (i % 3 ? 0.8 : 1.24);
    ctx.globalAlpha = clamp(Math.sin(foam * Math.PI) * (0.65 + strength * 0.35));
    ellipse(ctx, Math.cos(angle) * radius, Math.sin(angle) * radius * 0.8, size, size * 0.57, '#c6fbec', angle);
  }
  ctx.restore();
}

function sharkTeeth(ctx: CanvasRenderingContext2D, open: number, top: number, bottom: number) {
  ctx.save();
  ctx.globalAlpha *= smoothPhase(0.07, 0.27, open);
  for (const side of [-1, 1]) {
    const lip = side === 1 ? top : bottom;
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.093 + (side === 1 ? 0 : 0.021);
      const y = lip + (-0.027 - lip) * (x / 0.447) ** 2;
      const reach = Math.min(0.17, open * 0.24) * (1 - Math.abs(x) * 0.87) * (side > 0 ? 1 : 0.76);
      const width = (1 - Math.abs(x) * 0.52) * 0.038;
      polygon(ctx, [[x - width, y], [x + width, y], [x + x * 0.042, y + reach * side]],
        i % 3 === 0 ? '#fff7d7' : '#dbe6d6');
    }
  }
  ctx.restore();
}

function paintMegalodon(ctx: CanvasRenderingContext2D, open: number) {
  polygon(ctx, [[0.01, -0.66], [-0.11, -0.91], [-0.04, -1.08], [0.2, -0.91], [0.34, -0.69]], '#3b6680', '#14384d');
  polygon(ctx, [[-0.035, -1.055], [0.171, -0.9], [0.222, -0.744], [0.071, -0.851]], '#628c9b');

  for (const side of [-1, 1]) {
    polygon(ctx, [[side * 0.435, -0.169], [side * 0.766, 0.127], [side * 0.823, 0.24],
      [side * 0.634, 0.226], [side * 0.442, 0.107]], '#3c6779', '#1a4055');
    polygon(ctx, [[side * 0.495, -0.073], [side * 0.722, 0.139], [side * 0.784, 0.209],
      [side * 0.59, 0.124]], '#779fac');
  }

  const hide = ctx.createLinearGradient(0, -0.75, 0, 0.31);
  hide.addColorStop(0, '#8cb8b8');
  hide.addColorStop(0.34, '#6b98a7');
  hide.addColorStop(0.68, '#457189');
  hide.addColorStop(1, '#274d67');
  ctx.beginPath();
  ctx.moveTo(0, -0.775);
  ctx.bezierCurveTo(0.289, -0.769, 0.415, -0.596, 0.522, -0.43);
  ctx.bezierCurveTo(0.693, -0.271, 0.681, -0.112, 0.609, 0.029);
  ctx.bezierCurveTo(0.53, 0.231, 0.292, 0.297, 0, 0.284);
  ctx.bezierCurveTo(-0.292, 0.297, -0.53, 0.231, -0.609, 0.029);
  ctx.bezierCurveTo(-0.681, -0.112, -0.693, -0.271, -0.522, -0.43);
  ctx.bezierCurveTo(-0.415, -0.596, -0.289, -0.769, 0, -0.775);
  ctx.fillStyle = hide;
  ctx.fill();
  ctx.strokeStyle = '#143649';
  ctx.lineWidth = 0.031;
  ctx.stroke();

  ellipse(ctx, 0, -0.528, 0.21, 0.069, '#d5e9da3d');
  ellipse(ctx, 0, -0.335, 0.31, 0.15, '#a6c9c555');

  const topLip = -0.06 - open * 0.162;
  const bottomLip = -0.018 + open * 0.348;
  ctx.beginPath();
  ctx.moveTo(-0.488, -0.021);
  ctx.quadraticCurveTo(0, 2 * (bottomLip + 0.13) + 0.021, 0.488, -0.021);
  ctx.quadraticCurveTo(0, 0.107, -0.488, -0.021);
  ctx.fillStyle = '#a5bdb0';
  ctx.fill();
  ctx.strokeStyle = '#3c6271';
  ctx.lineWidth = 0.024;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-0.447, -0.027);
  ctx.quadraticCurveTo(0, topLip * 2 + 0.027, 0.447, -0.027);
  ctx.quadraticCurveTo(0, bottomLip * 2 + 0.027, -0.447, -0.027);
  ctx.fillStyle = '#2b182b';
  ctx.fill();
  ctx.strokeStyle = open > 0.15 ? '#8b4b57' : '#234653';
  ctx.lineWidth = 0.036;
  ctx.stroke();

  if (open > 0.09) {
    ellipse(ctx, 0, bottomLip - open * 0.08, 0.173 * open, 0.055 * open, '#a25966');
    sharkTeeth(ctx, open, topLip, bottomLip);
  }

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    // Brows pitch down toward the snout. Yellow irises remain readable at tile scale.
    polygon(ctx, [[0.219, -0.314], [0.391, -0.452], [0.503, -0.368],
      [0.469, -0.257], [0.314, -0.239]], '#34566e');
    ellipse(ctx, 0.365, -0.332, 0.09, 0.055, '#173548', -0.42);
    ellipse(ctx, 0.351, -0.33, 0.041, 0.042, '#ffca7b', -0.42);
    ellipse(ctx, 0.342, -0.329, 0.015, 0.034, '#18343d', -0.22);
    ellipse(ctx, 0.341, -0.345, 0.009, 0.009, '#fff8da');
    ctx.beginPath();
    ctx.moveTo(0.223, -0.32);
    ctx.quadraticCurveTo(0.343, -0.415, 0.474, -0.395);
    ctx.strokeStyle = '#143a50';
    ctx.lineWidth = 0.043;
    ctx.stroke();
    ellipse(ctx, 0.13, -0.263, 0.024, 0.014, '#2c5066', -0.32);
    ellipse(ctx, 0.186, -0.239, 0.016, 0.012, '#345a6c', -0.32);
    for (let i = 0; i < 3; i++) {
      const shift = i * 0.05;
      ctx.beginPath();
      ctx.moveTo(0.582 - shift * 0.83, -0.175 + shift);
      ctx.quadraticCurveTo(0.591 - shift * 0.83, -0.086 + shift, 0.549 - shift * 0.83, -0.025 + shift);
      ctx.strokeStyle = '#264e65';
      ctx.lineWidth = 0.024;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }
}

function sharkHeadAt(
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rise: number, open: number,
) {
  // Share the same world center for all stages. Near the boundary only the perspective flips.
  const inward = y < 1.18 ? -1 : 1;
  const width = Math.min(1, Math.min(x, size - x) / 0.82);
  const margin = inward === 1 ? size - y : y;
  const height = Math.min(1, margin / 0.548);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, inward * height);
  ctx.beginPath();
  ctx.rect(-0.84, -1.15, 1.68, 1.7);
  ctx.clip();
  ctx.translate(0, (1 - rise) * 0.94);
  ctx.globalAlpha = clamp(rise * 2.5);
  paintMegalodon(ctx, open);
  ctx.restore();
}

function megalodonFlight(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number) {
  const rising = smoothPhase(0.19, 0.51, p);
  const open = smoothPhase(0.36, 0.64, p) * (1 - smoothPhase(0.885, 1, p));
  target(ctx, x, y, 0.38 + 0.075 * (1 - p), '#ffdc9b');
  sharkBoil(ctx, x, y, p, rising);
  if (p > 0.21) sharkHeadAt(ctx, x, y, size, rising, open);
  if (p > 0.28 && p < 0.56) splash(ctx, x, y, (p - 0.28) / 0.28);
}

function megalodonAftermath(
  ctx: CanvasRenderingContext2D, strike: ChartStrike, x: number, y: number, size: number, p: number,
) {
  if (p > 0.66) return;
  const descent = smoothPhase(0.045, 0.5, p);
  if (descent < 1) sharkHeadAt(ctx, x, y, size, 1 - descent, 0);
  ctx.save();
  ctx.globalAlpha = clamp(0.91 - p * 1.37);
  const miss = strike.outcome === 'miss';
  const radius = 0.29 + p * (strike.outcome === 'sunk' ? 1.9 : 1.54);
  ring(ctx, x, y, radius, miss ? '#9ff9e5' : '#fff0b2', 0.055 * (1 - p), 0.8);
  ring(ctx, x, y, radius * 0.73, '#e9fff2', 0.028, 0.8);
  for (let i = 0; i < 13; i++) {
    const angle = i * TAU / 13;
    const spray = radius * (0.86 + 0.18 * (i % 3));
    const jump = Math.sin(Math.PI * 1.5 * p) * (0.105 + i % 4 * 0.049);
    const drop = (0.032 + i % 3 * 0.009) * (1 - p * 0.75);
    ellipse(ctx, x + Math.cos(angle) * spray, y + Math.sin(angle) * spray * 0.8 - jump,
      drop, drop * 1.59, miss ? '#c7fff1' : '#fff5d1', angle);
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
  const aircraft = strike.style === 'plane' ? strike.aircraft ?? 'b-52' : undefined;
  useLayoutEffect(() => {
    const element = canvas.current,
      ctx = element?.getContext('2d');
    if (!element || !ctx) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cells = affectedCells(strike);
    const timing = strikeTiming(strike.style);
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
        const boundary = strike.startedAt + (phase === 'flight' ? timing.impact : timing.duration);
        timer = window.setTimeout(draw, Math.max(1, Math.ceil(boundary - now) + 1));
        return;
      }
      if (phase === 'flight') {
        switch (strike.style) {
          case 'plane':
            planeFlight(ctx, x, y, size, progress, aircraft ?? 'b-52');
            break;
          case 'iceberg':
            icebergFlight(ctx, x, y, size, progress);
            break;
          case 'tsunami':
            tsunamiFlight(ctx, x, y, size, progress);
            break;
          case 'orca':
            orcaFlight(ctx, x, y, size, progress);
            break;
          case 'megalodon':
            megalodonFlight(ctx, x, y, size, progress);
            break;
          case 'octopus':
            target(ctx, x, y, 0.4, '#facad9');
            drawOctopusStrike(ctx, x, y, size, progress);
            break;
          case 'pirate':
            target(ctx, x, y, 0.4, '#ffdc9b');
            drawPirateStrike(ctx, x, y, size, progress);
            break;
          default:
            missileFlight(ctx, strike, size, progress);
        }
      } else {
        if (aircraft) planeFlight(ctx, x, y, size, progress, aircraft, 'impact');
        if (strike.style === 'iceberg') icebergAftermath(ctx, strike, x, y, progress);
        if (strike.style === 'tsunami') waveAftermath(ctx, x, y, crossChart(x, size), progress);
        if (strike.style === 'megalodon') megalodonAftermath(ctx, strike, x, y, size, progress);
        if (strike.style === 'octopus') drawOctopusStrike(ctx, x, y, size, progress, strike.outcome);
        if (strike.style === 'pirate') drawPirateStrike(ctx, x, y, size, progress, strike.outcome);
        const burstProgress = hullBurstProgress(strike.style, progress);
        if (strike.outcome === 'miss') splash(ctx, x, y, progress);
        else cells.forEach((cell, index) => {
          const delay = cells.length === 1 ? 0 : (index * 0.34) / (cells.length - 1);
          const local = (burstProgress - delay) / (1 - delay);
          burst(
            ctx,
            cell.col + 0.5,
            cell.row + 0.5,
            local,
            strike.outcome === 'sunk' ? 1.26 : 0.89,
            0.7 + index * 0.81,
          );
        });
      }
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
  }, [aircraft, size, strike]);
  return (
    <canvas
      ref={canvas}
      data-testid="bs-strike-2d"
      data-outcome={strike.outcome}
      data-style={strike.style ?? 'missile'}
      data-aircraft={aircraft}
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
