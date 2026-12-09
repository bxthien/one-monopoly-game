import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useI18n } from '../../i18n/I18nContext.js';
import { FIXED_STEP, type CargoGame } from './physics.js';
import type { CargoEvent, CargoSnapshot } from './spec.js';
import type { CargoPreset, createCargoView } from './cargoView.js';
import { createFlatView } from './flatView.js';
import './scene.css';

export type { CargoPreset } from './cargoView.js';
export interface CargoSceneProps {
  game: CargoGame;
  preset: CargoPreset;
  cameraToken?: number;
  paused?: boolean;
  disabled?: boolean;
  onFrame: (state: CargoSnapshot, events: CargoEvent[]) => void;
  onAim?: (aim: { x: number; z: number }) => void;
}

export function CargoScene(props: CargoSceneProps) {
  const root = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    paper = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createCargoView>>(),
    flat = useRef<ReturnType<typeof createFlatView>>();
  const latest = useRef(props);
  latest.current = props;
  const [mode, setMode] = useState<'loading' | 'three' | 'flat'>('loading');
  const fingers = useRef(new Map<number, { x: number; y: number }>()),
    travel = useRef(0),
    drag = useRef(false);
  const { pick } = useI18n();
  useEffect(() => {
    const dom = canvas.current,
      plan = paper.current,
      host = root.current;
    if (!dom || !plan || !host) return;
    let alive = true,
      flatOnly = false,
      visible = true,
      frame = 0,
      last = 0,
      published = 0,
      time = 0,
      oldPhase = '',
      lastFlatDraw = 0;
    const game = props.game;
    setMode('loading');
    const reduced = window.matchMedia('(prefers-reduced-motion:reduce)');
    const fallback = () => {
      if (!alive || flatOnly) return;
      flatOnly = true;
      scene.current?.dispose();
      scene.current = undefined;
      flat.current = createFlatView(plan);
      setMode('flat');
    };
    const lost = (e: Event) => {
      e.preventDefault();
      fallback();
    };
    dom.addEventListener('webglcontextlost', lost);
    import('./cargoView.js')
      .then(({ createCargoView }) => {
        if (!alive || flatOnly) return;
        scene.current = createCargoView(dom, game.snapshot());
        scene.current.preset(latest.current.preset);
        setMode('three');
      })
      .catch(fallback);
    const wheel = (e: WheelEvent) => {
      if (!scene.current) return;
      e.preventDefault();
      scene.current.zoom(Math.exp(-Math.min(150, Math.max(-150, e.deltaY)) * 0.0017));
    };
    dom.addEventListener('wheel', wheel, { passive: false });
    const visibility = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    visibility.observe(host);
    // Rendering can stall behind a software GPU even when the JS loop is idle.
    // Share one elapsed clock so the settle deadline keeps advancing between paints.
    let physicsAt = performance.now();
    const advance = () => {
      const now = performance.now();
      const delta = Math.min(5 * FIXED_STEP, Math.max(0, now - physicsAt) / 1000);
      physicsAt = now;
      if (document.hidden || latest.current.paused) return;
      game.tick(delta);
      time += delta;
    };
    const heartbeat = window.setInterval(advance, 1000 / 60);
    const draw = (now: number) => {
      if (!alive) return;
      const actualDelta = last ? Math.max(0, (now - last) / 1000) : 0;
      last = now;
      advance();
      if (!document.hidden) {
        const s = game.snapshot(),
          events = game.takeEvents();
        if (visible || events.length) {
          if (scene.current) scene.current.draw(s, events, time, actualDelta, reduced.matches);
          if (flat.current && (now - lastFlatDraw > 64 || events.length || oldPhase !== s.phase)) {
            flat.current.draw(s);
            lastFlatDraw = now;
          }
        }
        if (now - published >= 94 || events.length || s.phase !== oldPhase) {
          host.dataset.aimX = String(s.guide.aim.x);
          host.dataset.aimZ = String(s.guide.aim.z);
          host.dataset.phase = s.phase;
          host.dataset.cameraPreset =
            scene.current?.getPreset() ?? (flatOnly ? 'top' : latest.current.preset);
          oldPhase = s.phase;
          published = now;
          latest.current.onFrame(s, events);
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      alive = false;
      window.clearInterval(heartbeat);
      cancelAnimationFrame(frame);
      visibility.disconnect();
      dom.removeEventListener('wheel', wheel);
      dom.removeEventListener('webglcontextlost', lost);
      scene.current?.dispose();
      scene.current = undefined;
      flat.current = undefined;
    };
  }, [props.game]);
  useEffect(() => {
    scene.current?.preset(props.preset);
  }, [props.preset, props.cameraToken]);
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (fingers.current.size === 0) {
      travel.current = 0;
      drag.current = false;
    } else drag.current = true;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const pointers = fingers.current,
      p = pointers.get(e.pointerId);
    if (!p) return;
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1],
      dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (other) {
      const before = Math.hypot(other.x - p.x, other.y - p.y),
        after = Math.hypot(other.x - e.clientX, other.y - e.clientY);
      if (before > 3 && after > 3) scene.current?.zoom(after / before);
    } else {
      travel.current += Math.hypot(dx, dy);
      if (travel.current > 4) drag.current = true;
      if (drag.current) scene.current?.orbit(dx, dy);
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (!fingers.current.delete(e.pointerId)) return;
    if (
      !drag.current &&
      e.type === 'pointerup' &&
      !props.disabled &&
      !props.paused &&
      props.game.snapshot().phase === 'aiming'
    ) {
      const hit = (scene.current ?? flat.current)?.pick(e.clientX, e.clientY);
      if (hit) {
        props.game.aimAt(hit.x, hit.z);
        props.onAim?.(hit);
      }
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  }
  const events = {
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: (e: PointerEvent<HTMLCanvasElement>) => {
      fingers.current.delete(e.pointerId);
    },
  };
  const label = pick({
    en: 'Cargo deck. Click to aim, drag to orbit, or use the loading controls.',
    vi: 'Boong hàng. Nhấn để ngắm, kéo để xoay hoặc dùng các nút điều khiển.',
    ko: '화물 갑판입니다. 클릭하여 조준하고 드래그하여 회전하거나 적재 컨트롤을 사용하세요.',
    zh: '货舱甲板。点击瞄准，拖动旋转，或使用装载控制。',
  });
  return (
    <div
      ref={root}
      className="cb-scene"
      data-testid="cb-scene"
      data-ready={mode !== 'loading'}
      data-renderer={mode}
    >
      <canvas
        ref={canvas}
        className="cb-world"
        aria-label={label}
        data-testid="cb-canvas"
        hidden={mode === 'flat'}
        {...events}
      />
      <canvas
        ref={paper}
        className="cb-world"
        aria-label={label}
        data-testid="cb-flat-canvas"
        hidden={mode !== 'flat'}
        {...events}
      />
      {mode === 'loading' && (
        <span
          className="cb-scene-loader"
          aria-label={pick({
            en: 'Loading harbor',
            vi: 'Đang tải cảng',
            ko: '항구 로딩 중',
            zh: '正在加载港口',
          })}
          role="status"
        />
      )}
      {mode === 'flat' && (
        <span className="cb-plan-note">
          {pick({
            en: 'Deck plan · 3D unavailable',
            vi: 'Sơ đồ boong · Không có 3D',
            ko: '갑판 도면 · 3D 사용 불가',
            zh: '甲板平面图 · 3D 不可用',
          })}
        </span>
      )}
    </div>
  );
}
