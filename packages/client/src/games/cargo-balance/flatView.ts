import { CARGO, VESSELS, type CargoSnapshot } from './spec.js';

/** The chart shares the live physics state and world coordinates with the three-dimensional harbor. */
export function createFlatView(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context) throw Error('Canvas unavailable');
  const ctx = context;
  let scale = 1,
    cx = 0,
    cz = 0,
    last: CargoSnapshot | undefined,
    frameW = 0,
    frameH = 0;
  const colors = {
    dry: '#b22c67',
    'high-cube': '#a62b63',
    tank: '#bcccd0',
    reefer: '#eff1e4',
    flatrack: '#cc9c63',
  };
  function draw(s: CargoSnapshot) {
    last = s;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const density = Math.min(window.devicePixelRatio || 1, 1.75);
    if (w !== frameW || h !== frameH) {
      frameW = w;
      frameH = h;
      canvas.width = w * density;
      canvas.height = h * density;
    }
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const sea = ctx.createLinearGradient(0, 0, w, h);
    sea.addColorStop(0, '#9cd1c7');
    sea.addColorStop(1, '#599cac');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, w, h);
    const vs = VESSELS[s.vessel],
      bow = -vs.length / 2,
      stern = vs.length / 2,
      hw = vs.width / 2;
    scale = Math.min((w - 24) / (vs.width + 8), (h - 24) / (vs.length + 8));
    cx = w * 0.53;
    cz = h * 0.51;
    ctx.translate(cx, cz);
    ctx.scale(scale, scale);
    ctx.lineWidth = 0.065;
    ctx.fillStyle = '#e0d0ab';
    ctx.fillRect(-w / scale, -24, w / scale - hw - 1.8, 48);
    ctx.strokeStyle = '#c59d54';
    ctx.setLineDash([0.5, 0.34]);
    ctx.beginPath();
    ctx.moveTo(-hw - 1.94, -24);
    ctx.lineTo(-hw - 1.94, 24);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(-hw, stern + 1.5);
    ctx.lineTo(-hw, bow);
    ctx.quadraticCurveTo(-hw, bow - 1.8, 0, bow - 3.75);
    ctx.quadraticCurveTo(hw, bow - 1.8, hw, bow);
    ctx.lineTo(hw, stern + 1.5);
    ctx.quadraticCurveTo(hw * 0.65, stern + 3.15, 0, stern + 3.07);
    ctx.quadraticCurveTo(-hw * 0.7, stern + 3.1, -hw, stern + 1.5);
    ctx.closePath();
    ctx.fillStyle = s.vessel === 'magenta' ? '#a62260' : s.vessel === 'apus' ? '#196d71' : '#274a67';
    ctx.fill();
    ctx.strokeStyle = '#244956';
    ctx.stroke();
    ctx.fillStyle = '#b7b5a4';
    ctx.fillRect(-hw + 0.13, bow, vs.width - 0.26, vs.length);
    for (let r = 0; r < vs.bays; r++)
      for (let c = 0; c < vs.lanes; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#d1c6a7' : '#dbd2b6';
        ctx.fillRect(
          -hw + 0.17 + (c * (vs.width - 0.28)) / vs.lanes,
          bow + 0.11 + (r * (vs.length - 0.21)) / vs.bays,
          (vs.width - 0.28) / vs.lanes - 0.09,
          (vs.length - 0.21) / vs.bays - 0.09,
        );
      }
    ctx.fillStyle = '#fff2d6';
    ctx.fillRect(-hw + 0.53, stern + 0.15, vs.width - 1.06, 2.08);
    ctx.fillStyle = '#607d84';
    ctx.fillRect(-hw + 1.03, stern + 0.58, vs.width - 2.06, 0.62);
    for (const c of [...s.cargo].sort((a, b) => a.position.y - b.position.y)) {
      const size = CARGO[c.type],
        q = c.quaternion;
      ctx.save();
      ctx.translate(c.position.x, c.position.z);
      ctx.rotate(-Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z)));
      ctx.fillStyle = colors[c.type];
      ctx.fillRect(-size.width / 2, -size.length / 2, size.width, size.length);
      ctx.strokeStyle = '#30545a';
      ctx.strokeRect(-size.width / 2, -size.length / 2, size.width, size.length);
      ctx.restore();
    }
    if (s.phase === 'aiming') {
      const g = s.guide,
        size = CARGO[s.current],
        w = g.aim.rotated ? size.length : size.width,
        d = g.aim.rotated ? size.width : size.length;
      ctx.strokeStyle = g.legal
        ? g.risk === 'balanced'
          ? '#10865d'
          : g.risk === 'tilting'
            ? '#a57217'
            : '#b22c51'
        : '#973649';
      ctx.fillStyle = '#f4ffe273';
      ctx.lineWidth = 0.14;
      ctx.fillRect(g.aim.x - w / 2, g.aim.z - d / 2, w, d);
      ctx.setLineDash([0.32, 0.15]);
      ctx.strokeRect(g.aim.x - w / 2, g.aim.z - d / 2, w, d);
      ctx.setLineDash([]);
    }
  }
  return {
    draw,
    pick(x: number, y: number) {
      if (!last) return null;
      const r = canvas.getBoundingClientRect(),
        localX = (x - r.left - cx) / scale,
        localZ = (y - r.top - cz) / scale,
        v = VESSELS[last.vessel];
      return Math.abs(localX) <= v.width / 2 + 0.35 && Math.abs(localZ) <= v.length / 2 + 0.3
        ? { x: localX, z: localZ }
        : null;
    },
  };
}
