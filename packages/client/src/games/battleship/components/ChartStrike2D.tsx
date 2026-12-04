import React, { useLayoutEffect, useRef } from 'react';
import { getShipCells, type Coord } from '@one-games/battleship-shared';
import {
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
  body.addColorStop(0, '#9aadb3');
  body.addColorStop(0.38, '#536974');
  body.addColorStop(1, '#273646');
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.16, 0.096, 0, 0, TAU);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = '#182a37';
  ctx.lineWidth = 0.02;
  ctx.stroke();
  polygon(ctx, [[0.06, -0.088], [0.1, -0.071], [0.1, 0.073], [0.06, 0.09]], '#fed184');
  ctx.restore();
}

function paintPlane(ctx: CanvasRenderingContext2D) {
  const wing = '#7eacae';
  const dark = '#214556';
  polygon(ctx, [
    [-0.48, -0.065], [-0.57, -0.29], [-0.43, -0.27], [-0.24, -0.075],
    [-0.24, 0.075], [-0.43, 0.27], [-0.57, 0.29], [-0.48, 0.065],
  ], wing, dark);
  polygon(ctx, [
    [-0.18, -0.058], [-0.37, -0.64], [-0.19, -0.65], [0.25, -0.122],
    [0.25, 0.122], [-0.19, 0.65], [-0.37, 0.64], [-0.18, 0.058],
  ], wing, dark);
  polygon(ctx, [[-0.35, -0.58], [-0.27, -0.64], [-0.19, -0.64], [-0.133, -0.566]], '#ef8055');
  polygon(ctx, [[-0.35, 0.58], [-0.27, 0.64], [-0.19, 0.64], [-0.133, 0.566]], '#ef8055');
  const body = ctx.createLinearGradient(0, -0.153, 0, 0.153);
  body.addColorStop(0, '#fff4d5');
  body.addColorStop(0.56, '#dbe6d5');
  body.addColorStop(1, '#7eabae');
  ctx.beginPath();
  ctx.moveTo(-0.62, 0);
  ctx.quadraticCurveTo(-0.27, -0.165, 0.35, -0.145);
  ctx.quadraticCurveTo(0.61, -0.143, 0.64, 0);
  ctx.quadraticCurveTo(0.61, 0.143, 0.35, 0.145);
  ctx.quadraticCurveTo(-0.27, 0.165, -0.62, 0);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 0.025;
  ctx.stroke();
  ellipse(ctx, 0.255, 0, 0.2, 0.08, '#2d6174');
  ellipse(ctx, 0.281, -0.027, 0.113, 0.022, '#9fe6df');
  ellipse(ctx, 0.637, 0, 0.08, 0.234, '#c9f0e94f', -0.13);
  ellipse(ctx, 0.633, 0, 0.069, 0.07, '#d28356');
  ellipse(ctx, 0.665, 0, 0.034, 0.035, '#f3c17b');
}

function planeFlight(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number) {
  const direction = crossChart(x, size);
  const rise = y > 1.3 ? -0.98 : 0.96;
  const release = 0.39;
  const releaseX = x - direction * 0.63;
  const planeX = releaseX + direction * (p - release) * 4.25;
  const planeY = y + rise + Math.sin(p * TAU) * 0.075;
  const latchOffset = Math.sign(rise) * 0.25;
  target(ctx, x, y, 0.38 + 0.07 * (1 - p), '#ffc58a');
  const drop = clamp((p - release) / (1 - release));
  if (p >= release) {
    const bx = releaseX + (x - releaseX) * drop;
    const by = y + (rise + Math.sin(release * TAU) * 0.075 - latchOffset) * (1 - drop ** 2);
    const pitch = Math.atan2(y - by, x - bx);
    for (let i = 1; i <= 3; i++) {
      const back = Math.max(0, drop - i * 0.077);
      ellipse(
        ctx,
        releaseX + (x - releaseX) * back,
        y + (rise + Math.sin(release * TAU) * 0.075 - latchOffset) * (1 - back ** 2),
        0.07 - i * 0.012, 0.046, `rgba(245,224,179,${0.29 - i * 0.049})`,
      );
    }
    paintBomb(ctx, bx, by, pitch);
  }

  ctx.save();
  ctx.translate(planeX, planeY);
  ctx.scale(direction * 1.35, 1.1);
  for (let i = 1; i <= 4; i++) {
    ellipse(ctx, -0.55 - 0.19 * i, -0.027 * Math.sin(i + p * 13), 0.07 + i * 0.019, 0.052 + i * 0.018,
      `rgba(195,233,230,${0.28 - 0.05 * i})`);
  }
  paintPlane(ctx);
  ctx.restore();
  if (p < release) paintBomb(ctx, planeX, planeY - latchOffset, direction > 0 ? 0 : Math.PI);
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

function sharkWake(ctx: CanvasRenderingContext2D, x: number, y: number, direction: number, progress: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  ctx.globalAlpha = clamp(1 - progress);
  ellipse(ctx, -0.48, 0.01, 0.98, 0.19, '#082f46');
  ctx.beginPath();
  ctx.moveTo(-1.36, -0.27);
  ctx.bezierCurveTo(-0.78, -0.26, -0.31, -0.11, 0.03, 0);
  ctx.bezierCurveTo(-0.37, 0.14, -0.74, 0.24, -1.37, 0.29);
  ctx.strokeStyle = '#9ce1df';
  ctx.lineWidth = 0.027;
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const offset = (i % 2 ? 1 : -1) * (0.056 + i * 0.031);
    ellipse(ctx, -0.35 - i * 0.17, offset, 0.053 + i * 0.009, 0.015, '#d3fcf0', -offset * 0.4);
  }
  ctx.restore();
}

function sharkTeeth(ctx: CanvasRenderingContext2D, side: number) {
  // The gaps between the teeth are broad enough to read on a small board.
  for (let i = 0; i < 6; i++) {
    const place = 0.087 + i * 0.089;
    const length = 0.078 + 0.065 * Math.sin((i / 6) * Math.PI);
    polygon(ctx, [
      [place - 0.038, 0],
      [place + 0.037, 0],
      [place - 0.006, length * side],
    ], i === 4 ? '#fff7cd' : '#e8f1de');
  }
}

function paintMegalodon(ctx: CanvasRenderingContext2D, open: number, wag: number) {
  const upperAngle = -0.27 * open;
  const lowerAngle = 0.96 * open;

  // The tail, swept dorsal fin, and flared pectoral fin keep the profile sharp.
  ctx.save();
  ctx.translate(-2.14, 0.02);
  ctx.rotate(wag);
  polygon(ctx, [[0, -0.055], [-0.273, -0.65], [-0.305, -0.73], [-0.115, -0.627],
    [0.153, -0.08], [-0.17, 0.46], [-0.26, 0.46], [-0.145, 0.178]], '#416575', '#12394a');
  polygon(ctx, [[-0.27, -0.65], [-0.11, -0.534], [0.05, -0.065], [-0.08, -0.091]], '#769caa');
  ctx.restore();
  polygon(ctx, [
    [-1.74, -0.153], [-1.48, -0.447], [-1.54, -0.825], [-1.322, -0.743],
    [-1.053, -0.277], [-1.015, -0.214],
  ], '#416776', '#173f51');
  polygon(ctx, [[-1.54, -0.78], [-1.347, -0.707], [-1.135, -0.322], [-1.37, -0.429]], '#638892');

  const hide = ctx.createLinearGradient(0, -0.42, 0, 0.33);
  hide.addColorStop(0, '#90bac0');
  hide.addColorStop(0.33, '#517e8b');
  hide.addColorStop(0.7, '#325d71');
  hide.addColorStop(1, '#173e58');
  ctx.beginPath();
  ctx.moveTo(-2.22, 0.043);
  ctx.bezierCurveTo(-1.86, -0.125, -1.53, -0.273, -1.14, -0.355);
  ctx.bezierCurveTo(-0.794, -0.403, -0.585, -0.383, -0.482, -0.296);
  ctx.bezierCurveTo(-0.604, -0.165, -0.509, 0.147, -0.688, 0.28);
  ctx.bezierCurveTo(-1.139, 0.409, -1.748, 0.227, -2.22, 0.043);
  ctx.fillStyle = hide;
  ctx.fill();
  ctx.strokeStyle = '#15394c';
  ctx.lineWidth = 0.026;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-2.142, 0.052);
  ctx.bezierCurveTo(-1.792, 0.166, -1.009, 0.247, -0.699, 0.099);
  ctx.quadraticCurveTo(-0.665, 0.178, -0.714, 0.258);
  ctx.bezierCurveTo(-1.089, 0.377, -1.774, 0.225, -2.142, 0.052);
  ctx.fillStyle = '#b0c7ba';
  ctx.fill();

  ctx.translate(-0.72, 0.018);
  if (open > 0.04) {
    ctx.beginPath();
    ctx.moveTo(-0.166, -0.05);
    ctx.lineTo(0.641 * Math.cos(upperAngle), 0.641 * Math.sin(upperAngle));
    ctx.lineTo(0.587 * Math.cos(lowerAngle), 0.587 * Math.sin(lowerAngle));
    ctx.quadraticCurveTo(-0.097, 0.303 * open + 0.067, -0.166, -0.05);
    ctx.fillStyle = '#3f2537';
    ctx.fill();
    ellipse(ctx, 0.235, 0.108 * open, 0.236, 0.064 * open, '#ae676b', 0.28);
  }

  ctx.save();
  ctx.rotate(lowerAngle);
  ctx.beginPath();
  ctx.moveTo(-0.171, 0.124);
  ctx.quadraticCurveTo(-0.066, 0.021, 0.207, 0.024);
  ctx.lineTo(0.538, 0.005);
  ctx.quadraticCurveTo(0.672, 0.006, 0.601, 0.087);
  ctx.quadraticCurveTo(0.336, 0.272, -0.171, 0.124);
  ctx.fillStyle = '#a8c0bc';
  ctx.fill();
  ctx.strokeStyle = '#254953';
  ctx.lineWidth = 0.023;
  ctx.stroke();
  if (open > 0.16) sharkTeeth(ctx, -1);
  ctx.restore();

  ctx.save();
  ctx.rotate(upperAngle);
  ctx.beginPath();
  ctx.moveTo(-0.214, -0.23);
  ctx.bezierCurveTo(-0.032, -0.429, 0.562, -0.377, 0.708, -0.149);
  ctx.bezierCurveTo(0.765, -0.08, 0.717, -0.022, 0.648, -0.015);
  ctx.quadraticCurveTo(0.249, 0.034, -0.145, 0.053);
  ctx.quadraticCurveTo(-0.26, 0.002, -0.214, -0.23);
  ctx.fillStyle = hide;
  ctx.fill();
  ctx.strokeStyle = '#173b4c';
  ctx.lineWidth = 0.025;
  ctx.stroke();

  if (open > 0.16) sharkTeeth(ctx, 1);
  ellipse(ctx, 0.312, -0.195, 0.071, 0.060, '#9bad9e', -0.18);
  ellipse(ctx, 0.323, -0.196, 0.044, 0.047, '#ffbf69', -0.1);
  ellipse(ctx, 0.337, -0.201, 0.019, 0.031, '#13283b');
  ellipse(ctx, 0.346, -0.218, 0.008, 0.009, '#ffffec');
  ellipse(ctx, 0.592, -0.092, 0.023, 0.014, '#244555', 0.39);
  ctx.restore();

  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const offset = -0.268 - i * 0.065;
    ctx.beginPath();
    ctx.moveTo(offset, -0.149);
    ctx.quadraticCurveTo(offset - 0.067, -0.056, offset - 0.024, 0.064);
    ctx.strokeStyle = i === 0 ? '#18394c' : '#235265';
    ctx.lineWidth = 0.023 - i * 0.002;
    ctx.stroke();
  }
  polygon(ctx, [[-0.258, 0.073], [-0.51, 0.422], [-0.847, 0.601], [-0.782, 0.422], [-0.639, 0.111]],
    '#4a7987', '#214c60');
  polygon(ctx, [[-0.655, 0.081], [-0.454, 0.078], [-0.734, 0.459], [-0.847, 0.601], [-0.777, 0.419]], '#6c98a2');
}

function megalodonFlight(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number) {
  const direction = crossChart(x, size);
  const bottomSide = y < 1.45;
  const launch = x - direction * 3.24;
  const glide = p * 0.62 + p ** 3 * 0.38;
  const px = launch + direction * glide * 3.24;
  const lift = Math.sin(Math.PI * clamp((p - 0.22) / 0.78));
  const pathHeight = bottomSide ? -0.55 : Math.min(1.11, y - 0.73);
  const py = y - pathHeight * lift;
  const pitch = bottomSide ? -0.41 + 0.51 * lift : -0.52 * Math.cos(Math.PI * p);
  const open = Math.sin(clamp((p - 0.36) / 0.27) * Math.PI / 2) * (1 - clamp((p - 0.80) / 0.20) ** 2.7);
  target(ctx, x, y, 0.39 + 0.1 * (1 - p), '#ffde9c');
  sharkWake(ctx, px, y, direction, Math.min(0.9, p * 1.05));
  if (p < 0.39) {
    ctx.save();
    ctx.translate(px - direction * 0.66, y);
    ctx.scale(direction, 1);
    ctx.globalAlpha = clamp((0.39 - p) / 0.09);
    polygon(ctx, [[-0.341, 0.03], [-0.074, -0.206], [-0.149, -0.35], [0.08, -0.309], [0.244, 0.03]],
      '#507887', '#1a4e64');
    ring(ctx, -0.113, 0.015, 0.34, '#91dedc', 0.022, 0.23);
    ctx.restore();
  }
  if (p < 0.24) return;
  if (p < 0.66) {
    const breaking = clamp((p - 0.24) / 0.42);
    splash(ctx, launch + direction * 0.57, y, breaking);
  }
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(direction, 1);
  ctx.rotate(pitch);
  ctx.globalAlpha = clamp((p - 0.24) / 0.125);
  paintMegalodon(ctx, open, 0.14 * Math.sin(p * 20) * (1 - p));
  ctx.restore();
}

function megalodonAftermath(ctx: CanvasRenderingContext2D, x: number, y: number, direction: number, p: number) {
  if (p > 0.59) return;
  const dive = clamp(p / 0.42);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 3.45, y - 1.6, 6.9, 1.83);
  ctx.clip();
  ctx.translate(x + direction * 0.7 * dive, y + 0.9 * dive);
  ctx.scale(direction * (1 - 0.12 * dive), 1 - 0.1 * dive);
  const contactPitch = y < 1.45 ? -0.41 : 0.52;
  ctx.rotate(contactPitch + (0.95 - contactPitch) * dive);
  ctx.globalAlpha = 1 - dive;
  paintMegalodon(ctx, 0, 0.11 * Math.sin(dive * 15) * (1 - dive));
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = clamp(0.76 - p * 1.25);
  ring(ctx, x, y, 0.16 + p * 1.35, '#aef5e6', 0.06 * (1 - p), 0.63);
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
            planeFlight(ctx, x, y, size, progress);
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
          default:
            missileFlight(ctx, strike, size, progress);
        }
      } else {
        if (strike.style === 'iceberg') icebergAftermath(ctx, strike, x, y, progress);
        if (strike.style === 'tsunami') waveAftermath(ctx, x, y, crossChart(x, size), progress);
        if (strike.style === 'megalodon') megalodonAftermath(ctx, x, y, crossChart(x, size), progress);
        if (strike.outcome === 'miss') splash(ctx, x, y, progress);
        else cells.forEach((cell, index) => {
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
  }, [size, strike]);
  return (
    <canvas
      ref={canvas}
      data-testid="bs-strike-2d"
      data-outcome={strike.outcome}
      data-style={strike.style ?? 'missile'}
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
