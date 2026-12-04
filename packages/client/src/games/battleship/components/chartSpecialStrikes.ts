import type { ShotOutcome } from '@one-games/battleship-shared';

type Point = [x: number, y: number];
type Arm = [Point, Point, Point, Point];
const TAU = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function ease(p: number, from: number, to: number) {
  const t = clamp((p - from) / (to - from));
  return t * t * (3 - 2 * t);
}

function oval(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number,
  fill: string | CanvasGradient, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, angle, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function fillShape(ctx: CanvasRenderingContext2D, points: Point[], fill: string, edge?: string) {
  ctx.beginPath();
  for (const [i, [x, y]] of points.entries()) {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.lineWidth = 0.021;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = edge;
    ctx.stroke();
  }
}

function surfaceRing(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, width: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 0.61, 0, 0, TAU);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function pressure(ctx: CanvasRenderingContext2D, x: number, y: number, p: number, outcome?: ShotOutcome) {
  const water = !outcome || outcome === 'miss';
  const radius = 0.24 + p * (outcome === 'sunk' ? 1.16 : 0.79);
  ctx.save();
  ctx.globalAlpha = clamp(1 - p);
  surfaceRing(ctx, x, y, radius, water ? '#a5f3e6' : '#ffc6ae', 0.026 + (1 - p) * 0.018);
  surfaceRing(ctx, x, y, radius * 0.64, water ? '#59aab6' : '#f88eaa', 0.019);
  for (let i = 0; i < 10; i++) {
    const angle = i * TAU / 10 + 0.22;
    const spread = radius * (0.78 + (i % 3) * 0.17);
    const jump = Math.sin(p * Math.PI) * (0.13 + 0.025 * (i % 4));
    const drop = (0.024 + 0.007 * (i % 3)) * Math.max(0.34, 1 - p);
    oval(ctx, x + Math.cos(angle) * spread, y + Math.sin(angle) * spread * 0.6 - jump,
      drop, drop * 1.6, i % 3 ? '#e1fff4' : water ? '#79cddb' : '#ffd1bb', angle);
  }
  ctx.restore();
}

function curvePoint(arm: Arm, t: number): Point {
  const s = 1 - t;
  return [
    arm[0][0] * s ** 3 + 3 * arm[1][0] * t * s ** 2 + 3 * arm[2][0] * t ** 2 * s + arm[3][0] * t ** 3,
    arm[0][1] * s ** 3 + 3 * arm[1][1] * t * s ** 2 + 3 * arm[2][1] * t ** 2 * s + arm[3][1] * t ** 3,
  ];
}

function tentacle(ctx: CanvasRenderingContext2D, arm: Arm, thickness: number, cups: number, dark: boolean) {
  const segments = 25;
  const points = Array.from({ length: segments + 1 }, (_, i) => curvePoint(arm, i / segments));
  const outline = (side: number, taper = 1): Point[] => points.map(([x, y], i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(segments, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const normal = ((1 - i / segments) ** 0.66 * thickness + 0.013) * side * taper;
    const length = Math.hypot(dx, dy) || 1;
    return [x - dy / length * normal, y + dx / length * normal];
  });
  fillShape(ctx, [...outline(1), ...outline(-1).reverse()], dark ? '#824878' : '#a45391', '#492c55');
  fillShape(ctx, [...outline(0.68), ...outline(-0.40).reverse()], dark ? '#ba6c9d' : '#e98bb0');
  for (let i = 0; i < cups; i++) {
    const t = (i + 0.9) / (cups + 0.32);
    const p = curvePoint(arm, t);
    const next = curvePoint(arm, Math.min(1, t + 0.017));
    const angle = Math.atan2(next[1] - p[1], next[0] - p[0]);
    const dot = 0.020 + thickness * (1 - t) * 0.40;
    oval(ctx, ...p, dot * 1.13, dot * 0.81, dark ? '#edabc1' : '#ffd4d5', angle);
    oval(ctx, ...p, dot * 0.52, dot * 0.41, dark ? '#aa648e' : '#bc6d96', angle);
  }
}

const curlingArms: Arm[] = [
  [[-0.22, 0.13], [-0.94, 0.36], [-1.12, -0.72], [-0.66, -0.53]],
  [[0.19, 0.06], [0.78, -0.05], [1.03, -0.77], [0.58, -0.62]],
  [[0.24, 0.12], [0.53, 0.55], [1.47, 0.26], [0.99, 0.02]],
  [[0.22, 0.18], [0.54, 0.42], [0.64, 1.02], [0.27, 0.76]],
  [[0.07, 0.19], [0.1, 0.62], [-0.57, 1.05], [-0.43, 0.52]],
  [[-0.18, 0.21], [-0.63, 0.73], [-1.12, 0.6], [-0.96, 0.18]],
  [[-0.27, 0.12], [-0.72, 0.36], [-1.44, -0.12], [-1.16, -0.25]],
];

function octopusHead(ctx: CanvasRenderingContext2D) {
  const skin = ctx.createLinearGradient(-0.31, -0.57, 0.37, 0.31);
  skin.addColorStop(0, '#f9b8cb');
  skin.addColorStop(0.38, '#d978a4');
  skin.addColorStop(0.76, '#a95392');
  skin.addColorStop(1, '#793974');

  ctx.beginPath();
  ctx.moveTo(-0.432, 0.064);
  ctx.bezierCurveTo(-0.524, -0.135, -0.454, -0.457, -0.233, -0.559);
  ctx.bezierCurveTo(-0.043, -0.674, 0.316, -0.61, 0.441, -0.386);
  ctx.bezierCurveTo(0.559, -0.212, 0.509, 0.089, 0.349, 0.198);
  ctx.bezierCurveTo(0.174, 0.306, -0.306, 0.263, -0.432, 0.064);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.strokeStyle = '#512d59';
  ctx.lineWidth = 0.031;
  ctx.stroke();

  oval(ctx, -0.163, -0.462, 0.179, 0.068, '#ffe1d66c', -0.34);
  oval(ctx, 0.263, -0.337, 0.064, 0.045, '#ffcfcc80', 0.31);
  oval(ctx, 0.337, -0.278, 0.038, 0.03, '#f7b5cb95', 0.41);
  oval(ctx, 0.278, -0.224, 0.025, 0.023, '#f7b5cb9b');
  for (const side of [-1, 1]) {
    oval(ctx, side * 0.218, -0.105, 0.141, 0.087, '#633058', side * 0.26);
    oval(ctx, side * 0.198, -0.11, 0.090, 0.072, '#ffc37c', side * 0.25);
    oval(ctx, side * 0.177, -0.102, 0.062, 0.032, '#3b2243');
    oval(ctx, side * 0.159, -0.121, 0.018, 0.015, '#fff6cd');
    ctx.beginPath();
    ctx.moveTo(side * 0.119, -0.143);
    ctx.quadraticCurveTo(side * 0.216, -0.23, side * 0.328, -0.182);
    ctx.strokeStyle = '#7e4271';
    ctx.lineWidth = 0.039;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-0.07, 0.078);
  ctx.quadraticCurveTo(0, 0.042, 0.077, 0.073);
  ctx.strokeStyle = '#723364';
  ctx.lineWidth = 0.025;
  ctx.stroke();
}

export function drawOctopusStrike(
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number, outcome?: ShotOutcome,
) {
  const inwardX = x < size / 2 ? 1 : -1;
  const inwardY = y < 1.48 ? 1 : -1;
  const retreat = outcome ? ease(p, outcome === 'miss' ? 0.035 : 0.18, 0.69) : 0;
  const emerge = outcome ? 1 - retreat : ease(p, 0.12, 0.42);
  const reach = outcome ? 1 - retreat : ease(p, 0.47, 1);
  const pulse = outcome ? p : (p * 2.3) % 1;
  const headX = x + inwardX * 0.72;
  const headY = y + inwardY * 0.31 + (1 - emerge) * 0.28;
  pressure(ctx, x, y, pulse, outcome);
  if (emerge <= 0) return;

  ctx.save();
  ctx.globalAlpha *= emerge;
  ctx.translate(headX, headY);
  oval(ctx, 0, 0.11, 0.8, 0.31, '#18394d86');
  ctx.save();
  ctx.scale(inwardX, inwardY > 0 ? 0.80 : 1);
  curlingArms.forEach((arm, i) => {
    const bend = Math.sin(p * 14 + i * 1.42) * 0.087 * (1 - retreat);
    const scale = 0.66 + emerge * 0.34;
    const wave = arm.map(([ax, ay], j) => [ax * scale, ay * scale + j * bend / 3]) as Arm;
    tentacle(ctx, wave, 0.096 + (i % 3) * 0.013, 5 + i % 3, i % 3 !== 1);
  });
  ctx.restore();

  octopusHead(ctx);
  // The arm tip meets the cell center on the same frame as the shot result.
  const tipX = (x - headX) * reach;
  const tipY = (y - headY) * reach - Math.sin(reach * Math.PI) * 0.41;
  tentacle(ctx, [
    [-inwardX * 0.13, 0.156],
    [-inwardX * (0.43 + 0.34 * reach), 0.37 - 0.56 * reach],
    [tipX + inwardX * (0.34 + (1 - reach) * 0.22), tipY - 0.35],
    [tipX, tipY],
  ], 0.126, 8, false);
  ctx.restore();
}

function boatWake(ctx: CanvasRenderingContext2D, p: number) {
  ctx.beginPath();
  ctx.moveTo(0.46, 0.17);
  ctx.bezierCurveTo(-0.04, 0.29, -0.77, 0.06, -1.31, 0.24 + 0.025 * Math.sin(p * 12));
  ctx.strokeStyle = '#b9efe5';
  ctx.lineWidth = 0.036;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.28, 0.235);
  ctx.quadraticCurveTo(-0.67, 0.36, -1.06, 0.37 + 0.04 * Math.sin(p * 13));
  ctx.strokeStyle = '#70b8c18a';
  ctx.lineWidth = 0.027;
  ctx.stroke();
}

function pirateBoat(ctx: CanvasRenderingContext2D, p: number) {
  const wood = ctx.createLinearGradient(0, -0.12, 0, 0.22);
  wood.addColorStop(0, '#bd7659');
  wood.addColorStop(0.49, '#98563c');
  wood.addColorStop(1, '#633847');
  ctx.beginPath();
  ctx.moveTo(-0.786, -0.137);
  ctx.quadraticCurveTo(-0.092, -0.04, 0.819, -0.132);
  ctx.quadraticCurveTo(0.708, 0.027, 0.588, 0.131);
  ctx.quadraticCurveTo(0.427, 0.225, -0.465, 0.18);
  ctx.quadraticCurveTo(-0.707, 0.147, -0.786, -0.137);
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.strokeStyle = '#473348';
  ctx.lineWidth = 0.029;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-0.759, -0.1);
  ctx.quadraticCurveTo(-0.085, -0.013, 0.733, -0.099);
  ctx.strokeStyle = '#ffc381';
  ctx.lineWidth = 0.038;
  ctx.stroke();

  for (const peg of [-0.44, -0.23, -0.02, 0.19, 0.4]) {
    oval(ctx, peg, 0.048, 0.046, 0.035, '#624047');
    oval(ctx, peg - 0.005, 0.045, 0.025, 0.018, '#e7a56a');
  }
  fillShape(ctx, [[-0.63,-0.107], [-0.62,-0.25], [-0.37,-0.226], [-0.344,-0.09]], '#995f48', '#583c49');
  fillShape(ctx, [[0.526,-0.084],[0.656,-0.17],[0.867,-0.21],[0.801,-0.136]], '#d89b5c','#66474b');
  fillShape(ctx, [[-0.145,-0.086],[-0.125,-0.984],[-0.077,-0.976],[-0.08,-0.087]], '#b87555', '#664951');
  fillShape(ctx, [[-0.49,-0.656], [0.468,-0.702], [0.487,-0.659], [-0.49,-0.61]], '#a16954', '#674f4a');

  const sailShift = Math.sin(p * TAU) * 0.036;
  const canvas = ctx.createLinearGradient(-0.44, -0.68, 0.43, -0.24);
  canvas.addColorStop(0, '#e3c59f');
  canvas.addColorStop(0.55, '#fff1ca');
  canvas.addColorStop(1, '#dcc298');
  ctx.beginPath();
  ctx.moveTo(-0.417, -0.641);
  ctx.quadraticCurveTo(-0.043, -0.733, 0.419, -0.672);
  ctx.quadraticCurveTo(0.431 + sailShift, -0.439, 0.278, -0.268);
  ctx.quadraticCurveTo(-0.11, -0.31 + sailShift, -0.486, -0.232);
  ctx.quadraticCurveTo(-0.373, -0.42, -0.417, -0.641);
  ctx.fillStyle = canvas;
  ctx.fill();
  ctx.strokeStyle = '#795c58';
  ctx.lineWidth = 0.022;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-0.248, -0.651);
  ctx.quadraticCurveTo(-0.08 + sailShift, -0.487, -0.203, -0.277);
  ctx.moveTo(0.048, -0.692);
  ctx.quadraticCurveTo(0.192 + sailShift, -0.506, 0.051, -0.292);
  ctx.strokeStyle = '#bb998caa';
  ctx.lineWidth = 0.02;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-0.101, -0.976);
  ctx.quadraticCurveTo(0.125, -1.052, 0.351, -0.971 + sailShift);
  ctx.quadraticCurveTo(0.28, -0.868, 0.346, -0.797);
  ctx.quadraticCurveTo(0.102, -0.866, -0.102, -0.799);
  ctx.fillStyle = '#253146';
  ctx.fill();
  ctx.strokeStyle = '#0d233a';
  ctx.lineWidth = 0.017;
  ctx.stroke();
  // High contrast marks stay legible on the small square pennant.
  oval(ctx, 0.105, -0.916, 0.060, 0.042, '#fff2c7');
  fillShape(ctx, [[0.074,-0.9],[0.135,-0.9],[0.132,-0.866],[0.078,-0.865]], '#fff2c7');
  oval(ctx, 0.083, -0.918, 0.012, 0.013, '#253146');
  oval(ctx, 0.124, -0.918, 0.012, 0.013, '#253146');
  ctx.beginPath();
  ctx.moveTo(0.049,-0.869); ctx.lineTo(0.15,-0.833);
  ctx.moveTo(0.052,-0.832); ctx.lineTo(0.152,-0.872);
  ctx.strokeStyle = '#fff2c7';
  ctx.lineWidth = 0.012;
  ctx.stroke();
}

function boardingGear(ctx: CanvasRenderingContext2D, start: Point, end: Point, phase: number, miss: boolean) {
  ctx.save();
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const length = Math.hypot(dx, dy);
  if (length <= 0.02) {
    ctx.restore();
    return;
  }
  ctx.translate(...start);
  ctx.rotate(Math.atan2(dy, dx));
  const width = 0.067;
  fillShape(ctx, [[-0.037, -width], [length, -width * 0.75], [length, width * 0.75], [-0.037, width]], '#d29965', '#694753');
  ctx.beginPath();
  ctx.moveTo(0.012, -width * 0.34);
  ctx.lineTo(length - 0.025, -width * 0.31);
  ctx.moveTo(0.012, width * 0.36);
  ctx.lineTo(length - 0.025, width * 0.34);
  ctx.strokeStyle = '#f4c68e';
  ctx.lineWidth = 0.015;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-0.045, -0.025);
  ctx.bezierCurveTo(length * 0.23, -0.22 - 0.11 * phase, length * 0.67, -0.25, length + 0.028, -0.028);
  ctx.lineWidth = 0.031;
  ctx.strokeStyle = miss ? '#cb9d75' : '#ffe1aa';
  ctx.stroke();
  ctx.restore();
}

const boarderCloth = '#3a8c8b';
const boarderSkin = '#eaa777';

function sailorLimb(ctx: CanvasRenderingContext2D, from: Point, to: Point, width: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function pirateBoarder(
  ctx: CanvasRenderingContext2D, step: number, reach: number, coin: number, tumble: number,
) {
  const gait = Math.sin(step * TAU * 2.5) * 0.093 * Math.sin(Math.PI * step);
  const footY = -0.029 - Math.abs(gait) * 0.44;
  const hand: Point = [0.087 + 0.108 * reach + 0.051 * tumble, -0.217 - 0.213 * coin - 0.135 * tumble];
  sailorLimb(ctx, [-0.035, -0.36], [-0.121 - gait * 0.44, -0.22 - tumble * 0.22], 0.055, '#27696f');
  oval(ctx, -0.125 - gait * 0.44, -0.217 - tumble * 0.22, 0.031, 0.035, boarderSkin);
  sailorLimb(ctx, [-0.032, -0.145], [-0.047 - gait, footY], 0.053, '#524251');
  sailorLimb(ctx, [0.039, -0.142], [0.045 + gait, footY], 0.056, '#624353');
  oval(ctx, -0.033 - gait, footY, 0.047, 0.025, '#273447');
  oval(ctx, 0.064 + gait, footY, 0.048, 0.028, '#26384c');

  fillShape(ctx, [[-0.067,-0.365],[0.065,-0.365],[0.085,-0.192],[-0.062,-0.174],[-0.091,-0.269]],
    boarderCloth, '#234d59');
  fillShape(ctx, [[-0.068,-0.213],[0.078,-0.229],[0.083,-0.195],[-0.063,-0.179]], '#ffdd9e');
  sailorLimb(ctx, [0.054, -0.323], hand, 0.065, boarderCloth);
  oval(ctx, ...hand, 0.038, 0.035, boarderSkin);

  oval(ctx, 0.022, -0.436, 0.089, 0.088, '#392f40');
  oval(ctx, 0.03, -0.429, 0.075, 0.078, boarderSkin);
  oval(ctx, 0.102, -0.427, 0.024, 0.021, boarderSkin);
  oval(ctx, 0.064, -0.447, 0.011, 0.014, '#293647');
  oval(ctx, 0.011, -0.503, 0.091, 0.047, '#ed594d');
  fillShape(ctx, [[-0.060,-0.515],[-0.134,-0.494],[-0.151,-0.445 + gait * 0.32],
    [-0.101,-0.468],[-0.139,-0.452],[-0.072,-0.497]], '#e45446');
  oval(ctx, -0.052, -0.499, 0.042, 0.025, '#ff7457');

  if (coin > 0.04) {
    ctx.save();
    ctx.globalAlpha *= clamp(coin * 2.6);
    const shine = 0.043 + 0.032 * coin;
    oval(ctx, hand[0] + 0.023, hand[1] - 0.084, shine * 0.86, shine, '#a8714c');
    oval(ctx, hand[0] + 0.031, hand[1] - 0.089, shine * 0.72, shine * 0.86, '#ffce68');
    oval(ctx, hand[0] + 0.045, hand[1] - 0.11, shine * 0.24, shine * 0.66, '#fff1af', 0.2);
    ctx.restore();
  }
}

function boarderAt(
  ctx: CanvasRenderingContext2D, deck: Point, end: Point, x: number, y: number, heading: number,
  p: number, outcome?: ShotOutcome,
) {
  const miss = outcome === 'miss';
  const stride = outcome ? (miss ? 1 : 1 - ease(p, 0.39, 0.79)) : ease(p, 0.68, 1);
  const fall = miss ? ease(p, 0.035, 0.37) : 0;
  const coin = outcome && !miss ? ease(p, 0.08, 0.23) * (1 - ease(p, 0.49, 0.73)) : 0;
  const feetX = deck[0] + (end[0] - deck[0]) * stride - heading * 0.13 * (1 - stride) + heading * 0.14 * fall;
  const bob = outcome ? 0 : Math.abs(Math.sin(stride * TAU * 2.5)) * 0.065 * (1 - stride);
  const feetY = deck[1] + (end[1] - deck[1]) * stride - bob + fall * 0.51;
  const height = Math.min(1, (feetY - 0.017) / 0.62);
  const alpha = outcome ? (miss ? 1 - ease(fall, 0.67, 1) : 1 - ease(p, 0.75, 0.92)) : ease(p, 0.58, 0.65);
  if (alpha <= 0) return;

  ctx.save();
  if (miss) {
    ctx.beginPath();
    ctx.rect(x - 0.76, y - 0.77, 1.52, 0.9);
    ctx.clip();
  }
  ctx.translate(feetX, feetY);
  ctx.scale(heading, height);
  ctx.rotate(-1.28 * fall);
  ctx.globalAlpha *= alpha;
  pirateBoarder(ctx, stride, outcome ? 0.85 : ease(p, 0.84, 1), coin, Math.sin(fall * Math.PI));
  ctx.restore();
}

export function drawPirateStrike(
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number, outcome?: ShotOutcome,
) {
  const heading = x < size / 2 ? -1 : 1;
  const returning = Boolean(outcome);
  const miss = outcome === 'miss';
  const approach = returning ? 1 : ease(p, 0, 0.72);
  const recoil = returning ? ease(p, miss ? 0.06 : 0.28, 0.96) : 0;
  const slip = miss ? ease(p, 0.015, 0.28) : 0;
  const boatX = x - heading * (1.13 + (1 - approach) * 2.47 + recoil * 2.45);
  const boatY = y + 0.171 + (1 - approach) * 0.12 + Math.sin(p * TAU) * 0.036;
  const height = Math.min(0.99, (boatY - 0.016) / 1.06);

  if (outcome) pressure(ctx, x, y, p, outcome);
  ctx.save();
  ctx.translate(boatX, boatY);
  ctx.scale(heading, height);
  ctx.globalAlpha *= 1 - ease(recoil, 0.48, 1);
  boatWake(ctx, p);
  ctx.restore();

  const throwProgress = returning ? 1 - recoil : ease(p, 0.61, 1);
  const deck: Point = [boatX + heading * 0.73, boatY - height * 0.12];
  const end: Point = [
    deck[0] + (x - deck[0]) * throwProgress,
    deck[1] + (y - deck[1]) * throwProgress - Math.sin(throwProgress * Math.PI) * 0.21 + 0.36 * slip,
  ];
  if (throwProgress > 0 && slip < 1) {
    ctx.save();
    ctx.globalAlpha *= (1 - slip) * (1 - ease(recoil, 0.64, 1));
    boardingGear(ctx, deck, end, throwProgress, miss);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(boatX, boatY);
  ctx.scale(heading, height);
  ctx.rotate((returning ? -0.19 * recoil : -0.14 * (1 - approach)) + Math.sin(Math.PI * slip) * 0.3);
  ctx.globalAlpha *= 1 - ease(recoil, 0.52, 1);
  pirateBoat(ctx, p);
  ctx.restore();

  boarderAt(ctx, deck, end, x, y, heading, p, outcome);

  if (miss && p > 0.32 && p < 0.84) {
    // The hat surfaces as the boarder disappears beneath the ripple.
    const bob = (p - 0.32) / 0.52;
    ctx.save();
    ctx.translate(x + heading * bob * 0.34, y + 0.1 + Math.sin(bob * Math.PI * 4) * 0.067);
    ctx.rotate(heading * Math.sin(bob * Math.PI) * 0.66);
    ctx.globalAlpha *= Math.sin(bob * Math.PI);
    oval(ctx, 0, 0, 0.172, 0.042, '#443649');
    oval(ctx, -0.002, -0.039, 0.086, 0.053, '#684558');
    fillShape(ctx, [[-0.075,-0.04],[0.071,-0.04],[0.068,-0.019],[-0.079,-0.014]], '#e8a46c');
    ctx.restore();
  }
}
