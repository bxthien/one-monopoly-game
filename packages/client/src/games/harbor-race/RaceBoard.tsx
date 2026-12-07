import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Crosshair, Minus, Plus, RotateCcw, RotateCw, Scan } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext.js';
import { FlatBoard } from './FlatBoard.js';
import { word } from './words.js';
import type { RaceBoardProps } from './boardTypes.js';
import type { CameraCommand, createRaceScene } from './scene/raceScene.js';
import './race-board.css';

export type { RaceBoardProps } from './boardTypes.js';

function SpatialBoard(props: RaceBoardProps) {
  const { lang, pick } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createRaceScene>>();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef(false),
    travel = useRef(0);
  const [failed, setFailed] = useState(false),
    [ready, setReady] = useState(false);
  const [follow, setFollow] = useState(props.follow ?? true);
  const [systemReduced, setSystemReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [revision, setRevision] = useState(0);
  const latest = useRef(props);
  latest.current = { ...props, follow, reducedMotion: props.reducedMotion ?? systemReduced };
  useEffect(() => {
    setFollow(props.follow ?? true);
  }, [props.follow]);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setSystemReduced(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    scene.current?.sync(latest.current);
  });
  useEffect(() => {
    const element = canvas.current;
    if (!element || failed) return;
    let live = true;
    const lost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
    };
    const wheel = (event: WheelEvent) => {
      if (!scene.current) return;
      event.preventDefault();
      scene.current.magnify(Math.exp(-Math.min(140, Math.max(-140, event.deltaY)) * 0.0018));
    };
    element.addEventListener('webglcontextlost', lost);
    element.addEventListener('wheel', wheel, { passive: false });
    import('./scene/raceScene.js')
      .then(({ createRaceScene }) => {
        if (!live) return;
        scene.current = createRaceScene(
          element,
          (id) => buttons.current.get(id),
          () => setRevision((n) => n + 1),
        );
        scene.current.sync(latest.current);
        setReady(true);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      element.removeEventListener('webglcontextlost', lost);
      element.removeEventListener('wheel', wheel);
      scene.current?.dispose();
      scene.current = undefined;
    };
  }, [failed]);
  if (failed) return <PlanBoard {...props} unavailable />;
  const controls = [
    ['left', RotateCcw, pick({ en: 'Orbit left', vi: 'Xoay trái', ko: '왼쪽 회전', zh: '向左旋转' })],
    ['right', RotateCw, pick({ en: 'Orbit right', vi: 'Xoay phải', ko: '오른쪽 회전', zh: '向右旋转' })],
    ['out', Minus, pick({ en: 'Zoom out', vi: 'Thu nhỏ', ko: '축소', zh: '缩小' })],
    ['in', Plus, pick({ en: 'Zoom in', vi: 'Phóng to', ko: '확대', zh: '放大' })],
    ['reset', Scan, pick({ en: 'Fit board', vi: 'Vừa bàn chơi', ko: '보드 맞춤', zh: '适应棋盘' })],
  ] as const;
  const followLabel = pick({ en: 'Follow ships', vi: 'Theo dõi tàu', ko: '선박 추적', zh: '跟随船只' });
  const cameraLabel = pick({
    en: 'Board camera',
    vi: 'Góc bàn chơi',
    ko: '보드 카메라',
    zh: '棋盘视角',
  });
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!pointers.current.size) {
      drag.current = false;
      travel.current = 0;
    } else drag.current = true;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const points = pointers.current,
      last = points.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x,
      dy = e.clientY - last.y;
    const other = [...points].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(other.x - last.x, other.y - last.y),
        after = Math.hypot(other.x - e.clientX, other.y - e.clientY);
      if (before > 4 && after > 4) scene.current?.magnify(after / before);
    } else {
      travel.current += Math.hypot(dx, dy);
      if (travel.current > 4) drag.current = true;
      if (drag.current) scene.current?.orbit(dx, dy);
    }
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (!pointers.current.delete(e.pointerId)) return;
    if (!drag.current && e.type === 'pointerup') {
      const id = scene.current?.pick(e.clientX, e.clientY);
      if (id) latest.current.onSelectShip?.(id);
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  }
  return (
    <div
      className={['hr-race-table', props.className].filter(Boolean).join(' ')}
      role="group"
      aria-label={word(lang, 'race')}
      data-testid="hr-3d-board"
      data-ready={ready}
      data-follow={follow}
      data-camera-revision={revision}
    >
      <div className="hr-spatial-surface">
        <canvas
          ref={canvas}
          aria-label={word(lang, 'race')}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
        />
        {!ready && (
          <span
            className="hr-board-loading"
            role="status"
            aria-label={pick({
              en: 'Loading board',
              vi: 'Đang tải bàn chơi',
              ko: '보드 불러오는 중',
              zh: '正在加载棋盘',
            })}
          />
        )}
        {props.state.players.flatMap((player) =>
          player.ships
            .filter((ship) => props.selectableShipIds?.includes(ship.id) && props.onSelectShip)
            .map((ship) => (
              <button
                key={ship.id}
                type="button"
                className="hr-ship-target"
                ref={(node) => {
                  if (node) buttons.current.set(ship.id, node);
                  else buttons.current.delete(ship.id);
                }}
                aria-label={`${player.name}, ${word(lang, 'ship')} ${ship.slot + 1}`}
                aria-pressed={ship.id === props.selectedShipId}
                data-testid={`hr-3d-ship-${ship.id}`}
                onClick={() => props.onSelectShip?.(ship.id)}
              />
            )),
        )}
      </div>
      <div className="hr-board-camera" role="group" aria-label={cameraLabel}>
        {controls.map(([key, Icon, label]) => (
          <button
            key={key}
            type="button"
            title={label}
            aria-label={label}
            data-testid={`hr-camera-${key}`}
            onClick={() => scene.current?.command(key satisfies CameraCommand)}
          >
            <Icon aria-hidden size={16} strokeWidth={1.8} />
          </button>
        ))}
        <button
          type="button"
          title={followLabel}
          aria-label={followLabel}
          aria-pressed={follow}
          data-testid="hr-camera-follow"
          onClick={() => setFollow((value) => !value)}
        >
          <Crosshair aria-hidden size={16} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}

function PlanBoard(props: RaceBoardProps & { unavailable?: boolean }) {
  const { pick } = useI18n();
  const notified = useRef(false);
  useEffect(() => {
    if (props.state.phase !== 'finished') {
      notified.current = false;
      return;
    }
    if (!notified.current) {
      notified.current = true;
      props.onVictoryReady?.();
    }
  }, [props.state.phase, props.onVictoryReady]);
  return (
    <div className="hr-plan-wrap">
      <FlatBoard {...props} />
      {props.unavailable && (
        <span className="hr-plan-notice" role="status">
          {pick({
            en: '2D board · 3D unavailable',
            vi: 'Bàn 2D · 3D không khả dụng',
            ko: '2D 보드 · 3D 사용 불가',
            zh: '2D 棋盘 · 3D 不可用',
          })}
        </span>
      )}
    </div>
  );
}

export function RaceBoard(props: RaceBoardProps) {
  return props.view === '2d' ? <PlanBoard {...props} /> : <SpatialBoard {...props} />;
}
