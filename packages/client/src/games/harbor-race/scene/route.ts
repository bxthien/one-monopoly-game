import * as THREE from 'three';
import {
  HARBORS,
  PIERS,
  STARTS,
  TEAM_COLORS,
  TEAMS,
  TRACK,
  TRACK_KINDS,
  type TileKind,
} from '@one-games/harbor-race-shared';
import { ModelKit, tablet } from './modelKit.js';

const INK = '#244c58',
  CREAM = '#fffae7',
  SEA = '#378e92',
  PLUM = '#a93f78';

function mark(ctx: CanvasRenderingContext2D, kind: TileKind) {
  ctx.lineWidth = 0.07;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const line = (a: number[][]) => {
    ctx.beginPath();
    a.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  if (kind === 'gate') {
    ctx.beginPath();
    ctx.arc(0, -0.2, 0.075, 0, 2 * Math.PI);
    ctx.stroke();
    line([
      [0, -0.13],
      [0, 0.24],
    ]);
    line([
      [-0.14, -0.06],
      [0.14, -0.06],
    ]);
    ctx.beginPath();
    ctx.moveTo(-0.25, 0.07);
    ctx.quadraticCurveTo(-0.21, 0.23, 0, 0.27);
    ctx.quadraticCurveTo(0.22, 0.23, 0.25, 0.07);
    ctx.stroke();
    line([
      [-0.24, 0.15],
      [-0.25, 0.065],
      [-0.16, 0.08],
    ]);
    line([
      [0.16, 0.08],
      [0.25, 0.065],
      [0.24, 0.15],
    ]);
  } else if (kind === 'safe') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5,
        r = i % 2 ? 0.127 : 0.284;
      if (!i) ctx.moveTo(r * Math.cos(a), r * Math.sin(a));
      else ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'current') {
    line([
      [-0.26, -0.15],
      [-0.1, 0],
      [-0.26, 0.15],
    ]);
    line([
      [-0.02, -0.15],
      [0.14, 0],
      [-0.02, 0.15],
    ]);
  } else if (kind === 'whirlpool') {
    ctx.beginPath();
    for (let i = 0; i <= 54; i++) {
      const t = i / 54,
        a = t * 9.8,
        r = 0.275 * (1 - t) + 0.016;
      if (!i) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.stroke();
  } else if (kind === 'tailwind') {
    for (let i = 0; i < 3; i++) {
      const y = (i - 1) * 0.13,
        x = 0.12 + (i === 1 ? 0.09 : 0);
      ctx.beginPath();
      ctx.moveTo(-0.25 + i * 0.027, y);
      ctx.lineTo(x, y);
      ctx.quadraticCurveTo(x + 0.12, y, x + 0.078, y - 0.076);
      ctx.stroke();
    }
  }
}

const printWidth = 16.25;
function paper() {
  const size = 2048,
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Board print canvas unavailable');
  const scale = size / printWidth;
  ctx.scale(scale, scale);
  ctx.translate(printWidth / 2, printWidth / 2);
  const circle = (x: number, z: number, r: number, fill?: string, stroke?: string, line = 0.018) => {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = line;
      ctx.stroke();
    }
  };
  const lettering = (v: string, x: number, z: number, height: number, color: string, weight = 700) => {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${height}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(v, x, z);
  };
  TRACK.forEach(({ col, row }, i) => {
    const kind = TRACK_KINDS[i],
      team = TEAMS.find((t) => STARTS[t] === i),
      tone = team
        ? TEAM_COLORS[team]
        : kind === 'whirlpool'
          ? PLUM
          : kind === 'safe'
            ? '#926515'
            : kind === 'tailwind'
              ? '#17789c'
              : SEA;
    ctx.save();
    ctx.translate(col - 7, row - 7);
    if (kind === 'water') {
      circle(0, 0, 0.36, undefined, '#9bb9ae', 0.019);
      ctx.strokeStyle = '#c4cfb9';
      ctx.lineWidth = 0.022;
      ctx.beginPath();
      ctx.arc(0, 0, 0.298, 0.2, Math.PI * 0.73);
      ctx.stroke();
      lettering(String(i + 1).padStart(2, '0'), 0, -0.012, 0.325, INK, 750);
    } else {
      circle(0, 0, 0.376, tone);
      circle(0, 0, 0.323, undefined, '#fffae777', 0.011);
      ctx.save();
      ctx.translate(0, -0.037);
      ctx.scale(0.79, 0.79);
      ctx.fillStyle = ctx.strokeStyle = CREAM;
      mark(ctx, kind);
      ctx.restore();
      lettering(String(i + 1).padStart(2, '0'), 0, 0.235, 0.13, CREAM);
    }
    ctx.restore();
  });
  for (const team of TEAMS) {
    PIERS[team].forEach(({ row, col }, i) => {
      const x = col - 7,
        z = row - 7;
      circle(x, z, 0.26, undefined, '#ffffff60', 0.02);
      lettering(String(i + 1), x, z + 0.005, 0.29, CREAM);
    });
    HARBORS[team].forEach(({ row, col }, i) => {
      const x = col - 7,
        z = row - 7;
      circle(x, z, 0.408, undefined, '#fff5d0', 0.05);
      circle(x, z, 0.333, undefined, '#ffeccb86', 0.02);
      lettering(String.fromCharCode(65 + i), x, z, 0.245, '#fff8e5');
    });
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const map = new THREE.Mesh(
    new THREE.PlaneGeometry(printWidth, printWidth).rotateX(-Math.PI / 2),
    material,
  );
  map.position.y = 0.209;
  map.name = 'Registered route numerals and seamarks';
  return map;
}

export function createRaceRoute() {
  const root = new THREE.Group(),
    kit = new ModelKit();
  kit.add(tablet(16.07, 16.07, 0.14, 0.26, 0.06), '#284855', [0, -0.88, 0]);
  kit.add(tablet(16.18, 16.18, 0.095, 0.26, 0.045), '#a88960', [0, -0.732, 0]);
  kit.add(tablet(16.19, 16.19, 0.42, 0.26, 0.04), '#956445', [0, -0.622, 0]);
  kit.add(tablet(16.2, 16.2, 0.045, 0.25, 0.023), '#507473', [0, -0.221, 0]);
  kit.add(tablet(16.16, 16.16, 0.06, 0.24, 0.035), '#d8bd89', [0, -0.22, 0]);
  // Four brass-bound hardwood rails, their grain and graduation marks are physical raised inlays.
  for (let edge = 0; edge < 4; edge++) {
    const a = (edge * Math.PI) / 2,
      cs = Math.cos(a),
      sn = Math.sin(a);
    const rail = (u: number, v: number, y: number, w: number, d: number, h: number, color: string) => {
      kit.box([u * cs + v * sn, y, -u * sn + v * cs], [w, h, d], color, a);
    };
    rail(0, 7.885, 0.008, 15.54, 0.34, 0.092, '#e8ce95');
    rail(0, 7.72, 0.064, 15.47, 0.044, 0.053, '#8f714c');
    rail(0, 8.014, 0.073, 15.44, 0.037, 0.055, '#fae7b1');
    for (let j = -15; j <= 15; j++) {
      const length = j % 2 === 0 ? 0.105 : 0.056;
      rail(j / 2, 7.79 + length / 2, 0.062, 0.018, length, 0.008, '#8b7854');
    }
    for (const end of [-1, 1]) {
      const u = end * 7.83,
        v = 7.83;
      kit.cylinder([u * cs + v * sn, 0.073, -u * sn + v * cs], 0.067, 0.067, 0.043, '#a17a3e', 12);
    }
  }
  TRACK.forEach(({ row, col }, i) => {
    const x = col - 7,
      z = row - 7,
      team = TEAMS.find((t) => STARTS[t] === i);
    kit.add(tablet(0.905, 0.905, 0.13, 0.115, 0.021), team ? TEAM_COLORS[team] : '#e1c99a', [
      x,
      -0.073,
      z,
    ]);
    kit.add(tablet(0.863, 0.863, 0.042, 0.098, 0.018), team ? '#ffedc9' : '#fff8e4', [x, 0.065, z]);
  });
  for (const team of TEAMS)
    for (const { row, col } of PIERS[team]) {
      const x = col - 7,
        z = row - 7;
      kit.add(tablet(0.91, 0.91, 0.13, 0.11, 0.02), '#bfa985', [x, -0.052, z]);
      kit.add(tablet(0.858, 0.858, 0.06, 0.1, 0.018), TEAM_COLORS[team], [x, 0.091, z]);
    }
  root.add(kit.mesh('Teak racing case, buoy tiles and home piers'), paper());
  return root;
}
