import type { PortModel, Vec3 } from './geometry.js';
import { paintPort, studioLight, type PortLight } from './projection.js';

export function readBoardLight(slab: HTMLElement): PortLight {
  const x = -parseFloat(slab.style.getPropertyValue('--cast-x'));
  const y = parseFloat(slab.style.getPropertyValue('--cast-y'));
  const len = Math.hypot(x, y);
  if (!Number.isFinite(len) || len === 0) return studioLight;
  return { x: x / len, y: y / len, exposure: parseFloat(slab.style.getPropertyValue('--model-exposure')) || 1,
    moon: slab.dataset.light === 'moon', overcast: slab.dataset.weather === 'storm' ? 1 : slab.dataset.weather === 'showers' ? .55 : 0 };
}

interface BoardCamera {
  x: number;
  y: number;
  z: number;
  light: PortLight;
}
type Change = (camera: BoardCamera) => void;
const boards = new WeakMap<HTMLElement, { changes: Set<Change>; schedule: () => void; dispose: () => void }>();

// One computed transform and one scheduled frame per board. The inverse matrix also
// picks up camera pan, zoom, responsive defaults and the intermediate CSS transition.
function observeCamera(slab: HTMLElement, update: Change) {
  let entry = boards.get(slab);
  if (!entry) {
    let frame = 0;
    const changes = new Set<Change>();
    const lens = slab.parentElement!;
    function schedule() {
      if (!frame) frame = requestAnimationFrame(read);
    }
    function read() {
      frame = 0;
      const transform = getComputedStyle(slab).transform;
      const matrix = transform === 'none' ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(transform);
      const distance = parseFloat(getComputedStyle(lens).perspective) || 2000;
      const eye = new DOMPoint(0, 0, distance).matrixTransform(matrix.inverse());
      const light = readBoardLight(slab);
      changes.forEach(fn => fn({ x: eye.x, y: eye.y, z: eye.z, light }));
      if (slab.getAnimations().some(a => (a as CSSTransition).transitionProperty === 'transform' && a.playState === 'running')) schedule();
    }
    const observer = new MutationObserver(schedule);
    observer.observe(slab, { attributes: true, attributeFilter: ['style','class','data-weather','data-light','data-sky-phase'] });
    const resize = new ResizeObserver(schedule);
    resize.observe(lens);
    slab.addEventListener('transitionrun', schedule);
    slab.addEventListener('transitionend', schedule);
    entry = { changes, schedule, dispose() {
      observer.disconnect(); resize.disconnect(); cancelAnimationFrame(frame);
      slab.removeEventListener('transitionrun', schedule);
      slab.removeEventListener('transitionend', schedule);
    } };
    boards.set(slab, entry);
  }
  entry.changes.add(update);
  entry.schedule();
  return { schedule: entry.schedule, stop() {
    entry.changes.delete(update);
    if (!entry.changes.size) { entry.dispose(); boards.delete(slab); }
  } };
}

function anchorRelativeToSlab(host: HTMLElement, slab: HTMLElement) {
  let x = host.offsetWidth/2, y = host.offsetHeight/2;
  for(let node: HTMLElement | null = host; node && node !== slab; node = node.offsetParent as HTMLElement | null) {
    const parent = node.offsetParent as HTMLElement | null;
    x += node.offsetLeft + (parent?.clientLeft ?? 0);
    y += node.offsetTop + (parent?.clientTop ?? 0);
  }
  return { x: x - slab.offsetWidth/2, y: y - slab.offsetHeight/2 };
}

export function drawPortRelief(host: HTMLElement, canvas: HTMLCanvasElement, shadow: HTMLCanvasElement, model: PortModel) {
  const slab = host.closest<HTMLElement>('.chart-slab');
  const ctx = canvas.getContext('2d'), shadowContext = shadow.getContext('2d');
  if (!slab || !ctx || !shadowContext) return;
  const vertexMap = new Map<string, Vec3>();
  for (const face of model.faces) {
    for (const vertex of face.points) vertexMap.set(vertex.join(','), vertex);
  }
  const vertices = [...vertexMap.values()];
  let unit = 0, anchor = { x: 0, y: 0 }, lastPose = '', lastShadow = '';
  function measure() {
    // Models share a 9.8 by 6.9 unit quay, giving all tile pieces a consistent footprint.
    unit = Math.min(host.clientWidth / 11, host.clientHeight / 7.9);
    anchor = anchorRelativeToSlab(host, slab!);
    const resolution = Math.max(28, Math.min(160, Math.round(14 * unit * Math.min(2.25, Math.max(1.75, window.devicePixelRatio)))));
    canvas.width = canvas.height = resolution;
    shadow.width = shadow.height = Math.ceil(18*unit*2);
    shadow.style.width = shadow.style.height = (18*unit)+'px';
    lastPose = lastShadow = '';
  }
  measure();
  const watch = observeCamera(slab, camera => {
    if (!unit || camera.z <= 0) return;
    // Model Y points inland; CSS Y points down. Find the ray from this particular
    // quay to the perspective eye rather than reusing one angle around the perimeter.
    const dx = camera.x - anchor.x, dy = anchor.y - camera.y;
    const yaw = Math.round(Math.atan2(dx,dy)*90)/90;
    const elevation = Math.round(Math.atan2(camera.z,Math.hypot(dx,dy))*90)/90;
    const light = camera.light;
    const lightKey = [light.x,light.y,light.exposure,light.moon,light.overcast].join(',');
    const poseKey = yaw+','+elevation+','+lightKey;
    if (poseKey === lastPose) return;
    lastPose = poseKey;
    if (lastShadow !== lightKey) {
      // Project the actual silhouette onto the quay's ground plane along the light ray.
      const size=shadow.width, scale=size/18;
      shadowContext.setTransform(scale,0,0,-scale,size/2,size/2);
      shadowContext.clearRect(-9,-9,18,18);
      shadowContext.fillStyle='#234c56';
      for(const face of model.faces) {
        shadowContext.beginPath();
        face.points.forEach(([x,y,z],i) => {
          const px=x-light.x*z*.52, py=y-light.y*z*.52;
          if(i===0) shadowContext.moveTo(px,py); else shadowContext.lineTo(px,py);
        });
        shadowContext.closePath(); shadowContext.fill();
      }
      shadow.style.opacity = String(.23-.09*light.overcast);
      lastShadow = lightKey;
    }
    // Keep the whole landmark inside its art slot, including a crane boom or a mast
    // leaning toward the far rim in this camera view. Small pieces keep their scale.
    const sy = Math.sin(yaw), cy = Math.cos(yaw), se = Math.sin(elevation);
    const slope = Math.cos(elevation)/se;
    let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
    for (const [x,y,z] of vertices) {
      const px=x-sy*slope*z, py=-y+cy*slope*z;
      left=Math.min(left,px); right=Math.max(right,px);
      top=Math.min(top,py); bottom=Math.max(bottom,py);
    }
    const width = Math.max(1, host.clientWidth - 1);
    const height = Math.max(1, host.clientHeight - (host.clientHeight >= 20 ? 3 : 1));
    const pieceUnit = Math.min(unit,width/(right-left),height/(bottom-top));
    const originX = Math.max(-width/2-left*pieceUnit,Math.min(0,width/2-right*pieceUnit));
    const originY = Math.max(-height/2-top*pieceUnit,Math.min(0,height/2-bottom*pieceUnit));
    shadow.style.transform = `translate(calc(-50% + ${originX}px),calc(-50% + ${originY}px)) scale(${pieceUnit/unit})`;
    const fitted = paintPort(ctx, model, yaw, elevation, light);
    if (!fitted) return;
    // Lay the camera-facing image back onto the local tile plane. CSS applies the
    // board transform afterwards, providing the projected height and correct bearing.
    const s = pieceUnit / fitted.scale;
    const a = -cy*s, b = -sy*s, c = sy*s/se, d = -cy*s/se;
    const x = originX-a*fitted.originX-c*fitted.originY, y = originY-b*fitted.originX-d*fitted.originY;
    canvas.style.transform = `matrix(${a},${b},${c},${d},${x},${y})`;
    host.dataset.portReady = 'true';
    host.dataset.portYaw = String(Math.round(yaw*180/Math.PI));
  });
  const resize = new ResizeObserver(() => { measure(); watch.schedule(); });
  resize.observe(host);
  resize.observe(slab);
  return () => { resize.disconnect(); watch.stop(); };
}
