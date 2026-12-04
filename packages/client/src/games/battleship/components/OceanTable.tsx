import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Compass, Grid2X2, Minus, Plus, RotateCcw, RotateCw, Scan } from 'lucide-react';
import { getShipCells, type Coord } from '@one-games/battleship-shared';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import type { BattleshipBoardProps } from './BattleshipBoardProps.js';
import { BattleshipBoard2D } from './BattleshipBoard2D.js';
import type { TableScene } from './ocean/tableScene.js';
import { usePendingImpact } from './usePendingImpact.js';
import { chartBeforeImpact, resolveChartStrike } from './shotPresentation.js';
import './OceanTable.css';

type OceanTableProps = BattleshipBoardProps & { onUnavailable?: () => void };
const label = (row: number, col: number) => String.fromCharCode(65 + col) + (row + 1);
const same = (a: Coord | null, b: Coord | null) => a?.row === b?.row && a?.col === b?.col;
const CELL_PIXELS = 40;

export function OceanTable(props: OceanTableProps) {
  const {
    gridSize: size,
    mode,
    shots,
    ships,
    shipNames,
    interactive,
    previewCells,
    lastShot,
    strike: incomingStrike,
    onCellClick,
    onCellHover,
  } = props;
  const strike = useMemo(() => resolveChartStrike(incomingStrike, ships), [incomingStrike, ships]);
  const { pick, shipName } = useBattleshipText(shipNames);
  const keyboardHelp = useId();
  const stage = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    grid = useRef<HTMLDivElement>(null);
  const scene = useRef<TableScene | null>(null),
    latest = useRef(props);
  const [unavailable, setUnavailable] = useState(false),
    [ready, setReady] = useState(false);
  const [plan, setPlan] = useState(false);
  const [focusIndex, setFocusIndex] = useState(0),
    [highlight, setHighlight] = useState<Coord | null>(null);
  const highlighted = useRef<Coord | null>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    lastX: number;
    lastY: number;
    moving: boolean;
  } | null>(null);
  latest.current = strike === incomingStrike ? props : { ...props, strike };

  useEffect(() => {
    const host = stage.current,
      screen = canvas.current,
      inputs = grid.current;
    if (!host || !screen || !inputs || unavailable) return;
    let stopped = false,
      started = false,
      board: TableScene | null = null;
    setReady(false);
    setPlan(false);
    function fail() {
      if (stopped) return;
      setUnavailable(true);
      latest.current.onUnavailable?.();
    }
    function lost(event: Event) {
      event.preventDefault();
      fail();
    }
    async function start() {
      if (
        started ||
        stopped ||
        !host ||
        !screen ||
        !inputs ||
        host.clientWidth === 0 ||
        host.clientHeight === 0
      )
        return;
      started = true;
      try {
        const { createTableScene } = await import('./ocean/tableScene.js');
        if (stopped) return;
        board = createTableScene(host, screen, inputs, size);
        scene.current = board;
        board.update(latest.current);
        setReady(true);
      } catch {
        fail();
      }
    }
    screen.addEventListener('webglcontextlost', lost);
    const resize = new ResizeObserver(() => {
      void start();
    });
    resize.observe(host);
    void start();
    return () => {
      stopped = true;
      resize.disconnect();
      screen.removeEventListener('webglcontextlost', lost);
      if (scene.current === board) scene.current = null;
      board?.dispose();
    };
  }, [size, unavailable]);

  useEffect(() => {
    scene.current?.update(latest.current);
  }, [size, mode, ships, shipNames, shots, previewCells, lastShot, interactive, strike]);

  useEffect(() => {
    highlighted.current = null;
    setHighlight(null);
    scene.current?.hover(null);
  }, [interactive, mode]);

  const pending = usePendingImpact(strike);
  const chart = chartBeforeImpact(props, strike, pending);
  const currentShot = chart.lastShot && chart.shots.find((shot) => same(shot, chart.lastShot ?? null));
  const shotCells = new Map(shots.map((shot) => [label(shot.row, shot.col), shot]));
  const occupied = new Map<string, (typeof ships)[number]>();
  for (const ship of chart.ships)
    for (const coord of getShipCells(ship.origin, ship.length, ship.orientation))
      occupied.set(label(coord.row, coord.col), ship);
  const highlightedShip = highlight && occupied.get(label(highlight.row, highlight.col));
  const modes = {
    own: pick({ en: 'Your fleet', vi: 'Hạm đội của bạn', ko: '내 함대', zh: '我方舰队' }),
    enemy: pick({ en: 'Enemy chart', vi: 'Hải đồ địch', ko: '적 해역', zh: '敌方海域' }),
    placement: pick({ en: 'Fleet placement', vi: 'Bố trí hạm đội', ko: '함대 배치', zh: '舰队部署' }),
  };
  const outcomes = {
    hit: pick({ en: 'Hit', vi: 'Trúng', ko: '명중', zh: '命中' }),
    miss: pick({ en: 'Miss', vi: 'Trượt', ko: '빗나감', zh: '未命中' }),
    sunk: pick({ en: 'Sunk', vi: 'Đã chìm', ko: '침몰', zh: '击沉' }),
  };
  const controls = {
    plan: pick({ en: 'Plan view', vi: 'Nhìn từ trên', ko: '평면 보기', zh: '俯视图' }),
    left: pick({ en: 'Rotate left', vi: 'Xoay trái', ko: '왼쪽 회전', zh: '向左旋转' }),
    right: pick({ en: 'Rotate right', vi: 'Xoay phải', ko: '오른쪽 회전', zh: '向右旋转' }),
    fit: pick({ en: 'Fit table', vi: 'Vừa khung', ko: '탁자 맞춤', zh: '适应桌面' }),
    zoomIn: pick({ en: 'Zoom in', vi: 'Phóng to', ko: '확대', zh: '放大' }),
    zoomOut: pick({ en: 'Zoom out', vi: 'Thu nhỏ', ko: '축소', zh: '缩小' }),
    drag: pick({ en: 'Drag to orbit', vi: 'Kéo để xoay', ko: '드래그하여 회전', zh: '拖动旋转' }),
    loading: pick({
      en: 'Loading harbor…',
      vi: 'Đang tải bến cảng…',
      ko: '항구를 불러오는 중…',
      zh: '正在加载港口…',
    }),
  };
  function canUse(coord: Coord) {
    return (
      interactive &&
      (mode === 'placement' || (mode === 'enemy' && !shotCells.has(label(coord.row, coord.col))))
    );
  }
  function select(coord: Coord | null) {
    if (coord && canUse(coord)) onCellClick?.(coord);
  }
  function point(coord: Coord | null) {
    if (same(highlighted.current, coord)) return;
    highlighted.current = coord;
    setHighlight(coord);
    scene.current?.hover(coord);
    if (interactive) onCellHover?.(coord);
  }
  function pointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const motion = drag.current;
    if (!motion) {
      if (e.pointerType !== 'touch') point(scene.current?.pick(e.clientX, e.clientY) ?? null);
      return;
    }
    if (e.pointerId !== motion.id) return;
    if (!motion.moving && Math.hypot(e.clientX - motion.x, e.clientY - motion.y) < 6) return;
    if (!motion.moving) {
      motion.moving = true;
      setPlan(false);
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset.orbit = 'true';
      point(null);
    }
    scene.current?.orbit(e.clientX - motion.lastX, e.clientY - motion.lastY);
    motion.lastX = e.clientX;
    motion.lastY = e.clientY;
  }
  function endPointer(e: React.PointerEvent<HTMLDivElement>, cancel = false) {
    const motion = drag.current;
    if (!motion || motion.id !== e.pointerId) return;
    drag.current = null;
    delete e.currentTarget.dataset.orbit;
    if (!cancel && !motion.moving) {
      const coord = scene.current?.pick(e.clientX, e.clientY) ?? null;
      point(coord);
      select(coord);
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  }
  function moveFocus(event: React.KeyboardEvent<HTMLButtonElement>, row: number, col: number) {
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowDown':
      case 'ArrowLeft':
      case 'ArrowRight': {
        const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
        const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
        const next = scene.current?.neighbor({ row, col }, dx, dy);
        if (!next) return;
        ({ row, col } = next);
        break;
      }
      case 'Home':
        col = 0;
        if (event.ctrlKey) row = 0;
        break;
      case 'End':
        col = size - 1;
        if (event.ctrlKey) row = size - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    grid.current
      ?.querySelector<HTMLButtonElement>(`[data-cell-index="${row * size + col}"]`)
      ?.focus({ preventScroll: true });
  }
  if (unavailable)
    return (
      <div className="ocean-table-fallback" data-testid={`ocean-fallback-${mode}`}>
        <BattleshipBoard2D {...props} />
      </div>
    );

  return (
    <div
      className="ocean-table"
      data-mode={mode}
      data-tested-ready={ready}
      data-testid={`bs-board-3d-${mode}`}
    >
      <div
        className="ocean-table-stage"
        ref={stage}
        onPointerDown={(e) => {
          if (e.button !== 0 || drag.current) return;
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            moving: false,
          };
        }}
        onPointerMove={pointerMove}
        onPointerUp={(e) => endPointer(e)}
        onPointerCancel={(e) => endPointer(e, true)}
        onPointerLeave={(e) => {
          if (!drag.current?.moving) {
            drag.current = null;
            point(null);
          }
          if (e.pointerType === 'touch') point(null);
        }}
      >
        <canvas ref={canvas} className="ocean-table-canvas" aria-hidden="true" />
        <div
          className="ocean-table-inputs"
          ref={grid}
          role="group"
          aria-label={modes[mode]}
          aria-describedby={keyboardHelp}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) point(null);
          }}
          style={{
            width: size * CELL_PIXELS,
            height: size * CELL_PIXELS,
            gridTemplate: `repeat(${size},1fr) / repeat(${size},1fr)`,
          }}
        >
          {Array.from({ length: size * size }, (_, idx) => {
            const row = Math.floor(idx / size),
              col = idx % size,
              coord = { row, col },
              key = label(row, col),
              shot =
                pending && strike?.row === row && strike.col === col ? undefined : shotCells.get(key),
              ship = occupied.get(key);
            return (
              <button
                key={idx}
                type="button"
                className="ocean-table-cell"
                data-cell-index={idx}
                data-testid={`bs-cell-${mode}-${row}-${col}`}
                data-shot={shot?.outcome}
                aria-disabled={!canUse(coord)}
                aria-label={[key, ship && shipName(ship.id), shot && outcomes[shot.outcome]]
                  .filter(Boolean)
                  .join(', ')}
                tabIndex={ready && idx === Math.min(focusIndex, size * size - 1) ? 0 : -1}
                onFocus={() => {
                  setFocusIndex(idx);
                  point(coord);
                }}
                onKeyDown={(e) => moveFocus(e, row, col)}
                onClick={(e) => {
                  if (e.detail === 0 && scene.current) select(coord);
                }}
              />
            );
          })}
        </div>
        {!ready && (
          <span className="ocean-table-loading" role="status">
            {controls.loading}
          </span>
        )}
        {highlight && ready && (
          <output className="ocean-table-readout">
            {label(highlight.row, highlight.col)}{highlightedShip && ` · ${shipName(highlightedShip.id)}`}
          </output>
        )}
      </div>
      <div className="ocean-table-toolbar">
        <span className="ocean-table-instruction" title={controls.drag}>
          <Compass size={14} aria-hidden="true" />
          <span>{controls.drag}</span>
        </span>
        <div className="ocean-camera-controls">
          <button
            type="button"
            className="ocean-plan-view"
            aria-label={controls.plan}
            aria-pressed={plan}
            title={controls.plan}
            disabled={!ready}
            onClick={() => {
              scene.current?.plan(!plan);
              setPlan(!plan);
            }}
          >
            <Grid2X2 />
            <span>{controls.plan}</span>
          </button>
          <i aria-hidden="true" />
          <button
            type="button"
            aria-label={controls.left}
            title={controls.left}
            disabled={!ready}
            onClick={() => scene.current?.quarterTurn(-1)}
          >
            <RotateCcw />
          </button>
          <button
            type="button"
            aria-label={controls.right}
            title={controls.right}
            disabled={!ready}
            onClick={() => scene.current?.quarterTurn(1)}
          >
            <RotateCw />
          </button>
          <i aria-hidden="true" />
          <button
            type="button"
            aria-label={controls.zoomOut}
            title={controls.zoomOut}
            disabled={!ready}
            onClick={() => scene.current?.zoom(1 / 1.18)}
          >
            <Minus />
          </button>
          <button
            type="button"
            aria-label={controls.zoomIn}
            title={controls.zoomIn}
            disabled={!ready}
            onClick={() => scene.current?.zoom(1.18)}
          >
            <Plus />
          </button>
          <button
            type="button"
            aria-label={controls.fit}
            title={controls.fit}
            disabled={!ready}
            onClick={() => {
              scene.current?.reset();
              setPlan(false);
            }}
          >
            <Scan />
          </button>
        </div>
      </div>
      <span className="sr-only" id={keyboardHelp}>
        {pick({
          en: 'Use the arrow keys to explore the chart. Press Enter or Space to select a cell.',
          vi: 'Dùng phím mũi tên để di chuyển trên hải đồ. Nhấn Enter hoặc phím cách để chọn ô.',
          ko: '방향키로 해역을 탐색하세요. Enter 또는 스페이스바로 칸을 선택합니다.',
          zh: '使用方向键浏览海图。按回车键或空格键选择方格。',
        })}
      </span>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {currentShot
          ? `${modes[mode]}, ${label(currentShot.row, currentShot.col)}, ${outcomes[currentShot.outcome]}`
          : ''}
      </span>
    </div>
  );
}
