import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fitBoard, homeOrbit, tilePan, type BoardOrbit } from '../components/boardCamera.js';
import { TILE_CENTER_PERCENT } from '../components/boardCoordinates.js';

export const MIN_BOARD_ZOOM = 0.75;
export const MAX_BOARD_ZOOM = 2.5;
export const MIN_BOARD_TILT = 15;
export const MAX_BOARD_TILT = 68;

interface UseBoardZoomOptions {
  containerRef: React.RefObject<HTMLElement | null>;
  is3D: boolean;
  onManualOverride?: () => void;
}

export function useBoardZoom({ containerRef, is3D, onManualOverride }: UseBoardZoomOptions) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const width = el.clientWidth, height = el.clientHeight;
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef]);
  const [zoom, setZoomState] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [orbit, setOrbitState] = useState<BoardOrbit | null>(null);
  const [isInteracting, setIsInteracting] = useState(false);
  const [isOrbiting, setIsOrbiting] = useState(false);

  const baseOrbit = useMemo(() => homeOrbit(size.width), [size.width]);
  const resolvedOrbit = orbit ?? baseOrbit;
  // Keep board dimensions stable while orbiting (like Battleship's 3D table) so dragging never triggers DOM/canvas reflow.
  const fit = useMemo(() => fitBoard(size.width, size.height, baseOrbit, is3D),
    [size.width, size.height, baseOrbit.yaw, baseOrbit.tilt, is3D]);
  const fitRef = useRef(fit);
  fitRef.current = fit;
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const orbitRef = useRef<BoardOrbit | null>(null);
  const didDragRef = useRef(false);
  const onManualOverrideRef = useRef(onManualOverride);
  onManualOverrideRef.current = onManualOverride;

  const clampPan = useCallback((x: number, y: number, z: number) => {
    if (z <= 1.01) return { x: 0, y: 0 };
    // Every corner remains reachable when following a ship on a zoomed table.
    const maxOffset = fitRef.current.side * z * Math.SQRT1_2;
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, x)),
      y: Math.max(-maxOffset, Math.min(maxOffset, y)),
    };
  }, []);

  const applyView = useCallback((nextZoom: number, nextX: number, nextY: number) => {
    const clampedZoom = Math.max(MIN_BOARD_ZOOM, Math.min(MAX_BOARD_ZOOM, Number(nextZoom.toFixed(2))));
    const clampedPan = clampPan(nextX, nextY, clampedZoom);
    zoomRef.current = clampedZoom;
    panRef.current = clampedPan;
    setZoomState(clampedZoom);
    setPan(clampedPan);
  }, [clampPan]);

  const applyOrbit = useCallback((nextYaw: number, nextTilt: number) => {
    const clampedTilt = Math.max(MIN_BOARD_TILT, Math.min(MAX_BOARD_TILT, Number(nextTilt.toFixed(1))));
    const roundedYaw = Number(nextYaw.toFixed(1));
    const next = { yaw: roundedYaw, tilt: clampedTilt };
    orbitRef.current = next;
    setOrbitState(next);
  }, []);

  const stepOrbit = useCallback((deltaYaw: number, deltaTilt = 0) => {
    if (!is3D) return;
    setIsInteracting(false);
    onManualOverrideRef.current?.();
    const current = orbitRef.current ?? homeOrbit(containerRef.current?.clientWidth ?? 0);
    applyOrbit(current.yaw + deltaYaw, current.tilt + deltaTilt);
  }, [applyOrbit, containerRef, is3D]);

  const resetOrbit = useCallback(() => {
    onManualOverrideRef.current?.();
    setIsInteracting(false);
    setIsOrbiting(false);
    orbitRef.current = null;
    setOrbitState(null);
  }, []);

  const stepZoom = useCallback((delta: number) => {
    onManualOverrideRef.current?.();
    setIsInteracting(false);
    applyView(zoomRef.current + delta, panRef.current.x, panRef.current.y);
  }, [applyView]);

  const home = useCallback(() => {
    setIsInteracting(false);
    setIsOrbiting(false);
    orbitRef.current = null;
    setOrbitState(null);
    applyView(1, 0, 0);
  }, [applyView]);

  const resetZoom = useCallback(() => {
    onManualOverrideRef.current?.();
    home();
  }, [home]);

  const focusTile = useCallback((tileId: number, options?: { keepZoom?: boolean; zoom?: number }) => {
    const coord = TILE_CENTER_PERCENT[tileId];
    if (!coord) return;
    setIsInteracting(false);
    const defaultZoom = options?.zoom ?? 1.55;
    const targetZoom =
      options?.keepZoom && zoomRef.current >= 1.2
        ? zoomRef.current
        : defaultZoom;
    const currentOrbit = is3D ? orbitRef.current ?? homeOrbit(containerRef.current?.clientWidth ?? 0) : { yaw: 0, tilt: 0 };
    const offset = tilePan(coord, fitRef.current.side, targetZoom, currentOrbit);
    applyView(targetZoom, offset.x - fitRef.current.x, offset.y - fitRef.current.y);
  }, [applyView, containerRef, is3D]);

  // Direct wheel zoom (toward cursor), Battleship-style left-drag 3D orbit, right/shift-drag pan, and two-finger pinch
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let dragMode: 'none' | 'pan' | 'orbit' = 'none';
    let startX = 0;
    let startY = 0;
    let startPanX = 0;
    let startPanY = 0;
    let startYaw = -16;
    let startTilt = 39;
    let dragPointer: number | null = null;
    let suppressContextMenu = false;
    let wheelIdleTimer: ReturnType<typeof setTimeout> | null = null;

    const activePointers = new Map<number, { x: number; y: number }>();
    let pinchStartDist = 0;
    let pinchStartZoom = 1;
    let pinchStartPanX = 0;
    let pinchStartPanY = 0;
    let pinchStartMidX = 0;
    let pinchStartMidY = 0;

    const onWheel = (event: WheelEvent) => {
      if ((event.target as HTMLElement | null)?.closest('.world-port-atlas, .chart-zoom-hud')) return;
      event.preventDefault();
      onManualOverrideRef.current?.();
      setIsInteracting(true);

      const prevZoom = zoomRef.current;
      // Smooth exponential zoom for both mouse wheels and trackpad pinch gestures
      const clampedDelta = Math.max(-180, Math.min(180, event.deltaY));
      const sensitivity = event.ctrlKey || event.metaKey ? 0.008 : 0.0018;
      const factor = Math.exp(-clampedDelta * sensitivity);
      const nextZoom = Math.max(MIN_BOARD_ZOOM, Math.min(MAX_BOARD_ZOOM, Number((prevZoom * factor).toFixed(3))));

      // Zoom smoothly toward the pointer position, and ease back toward center when zooming out to 1x
      const rect = el.getBoundingClientRect();
      const pointerX = event.clientX - (rect.left + rect.width / 2);
      const pointerY = event.clientY - (rect.top + rect.height / 2);
      const ratio = nextZoom / prevZoom;
      const nextPanX = nextZoom <= 1.01 ? 0 : pointerX - (pointerX - panRef.current.x) * ratio;
      const nextPanY = nextZoom <= 1.01 ? 0 : pointerY - (pointerY - panRef.current.y) * ratio;

      applyView(nextZoom, nextPanX, nextPanY);
      if (wheelIdleTimer) clearTimeout(wheelIdleTimer);
      wheelIdleTimer = setTimeout(() => setIsInteracting(false), 140);
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.chart-zoom-hud, .chart-fast-forward, .world-port-atlas')) return;

      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (activePointers.size === 2) {
        onManualOverrideRef.current?.();
        const pts = Array.from(activePointers.values());
        pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        pinchStartZoom = zoomRef.current;
        pinchStartPanX = panRef.current.x;
        pinchStartPanY = panRef.current.y;
        pinchStartMidX = (pts[0].x + pts[1].x) / 2;
        pinchStartMidY = (pts[0].y + pts[1].y) / 2;
        dragMode = 'none';
        dragPointer = null;
        didDragRef.current = true;
        setIsInteracting(true);
        setIsOrbiting(false);
        return;
      }

      const current = orbitRef.current ?? homeOrbit(el.clientWidth);
      startYaw = current.yaw;
      startTilt = current.tilt;
      startX = event.clientX;
      startY = event.clientY;
      startPanX = panRef.current.x;
      startPanY = panRef.current.y;
      didDragRef.current = false;

      // In 3D mode (matching Battleship):
      // - Left-drag always orbits the 3D board cleanly.
      // - Right-drag, middle-drag, or Shift/Alt + left-drag pans the zoomed board.
      // In 2D mode:
      // - Left-drag pans the zoomed chart.
      if (is3D) {
        const wantsPan =
          event.pointerType === 'mouse' &&
          (event.button === 2 || event.button === 1 || (event.button === 0 && (event.shiftKey || event.altKey)));
        if (wantsPan) {
          event.preventDefault();
          dragMode = 'pan';
          dragPointer = event.pointerId;
          suppressContextMenu = event.button === 2;
          return;
        }
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        dragMode = 'orbit';
        dragPointer = event.pointerId;
        return;
      }

      if (event.button !== 0 && event.pointerType === 'mouse') return;
      dragMode = 'pan';
      dragPointer = event.pointerId;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (activePointers.has(event.pointerId)) {
        activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      }

      if (activePointers.size === 2 && pinchStartDist > 0) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const ratio = dist / pinchStartDist;
        applyView(
          pinchStartZoom * ratio,
          pinchStartPanX + (midX - pinchStartMidX),
          pinchStartPanY + (midY - pinchStartMidY),
        );
        return;
      }

      if (dragMode === 'none' || event.pointerId !== dragPointer) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!didDragRef.current && Math.hypot(dx, dy) < 6) return;

      if (dragMode === 'pan' && zoomRef.current <= 1.01) return;

      if (!didDragRef.current) {
        didDragRef.current = true;
        onManualOverrideRef.current?.();
        setIsInteracting(true);
        if (dragMode === 'orbit') setIsOrbiting(true);
        try {
          el.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture may fail for synthetic events
        }
      }

      if (dragMode === 'orbit') {
        // Smooth Battleship-calibrated orbit sensitivity
        applyOrbit(startYaw - dx * 0.36, startTilt - dy * 0.28);
      } else {
        applyView(zoomRef.current, startPanX + dx, startPanY + dy);
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!activePointers.has(event.pointerId) && dragPointer !== event.pointerId) return;
      activePointers.delete(event.pointerId);
      if (activePointers.size < 2) {
        pinchStartDist = 0;
      }
      if (el.hasPointerCapture(event.pointerId)) {
        try {
          el.releasePointerCapture(event.pointerId);
        } catch {
          // Ignore if already released
        }
      }
      if (dragMode !== 'none' || !activePointers.size) {
        dragMode = 'none';
        dragPointer = null;
        setIsInteracting(false);
        setIsOrbiting(false);
        setTimeout(() => {
          didDragRef.current = false;
          suppressContextMenu = false;
        }, 0);
      }
    };

    const onContextMenu = (event: MouseEvent) => {
      if (!is3D) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('.chart-zoom-hud, .chart-fast-forward, .world-port-atlas')) return;
      if (suppressContextMenu || dragMode === 'pan') {
        event.preventDefault();
      }
    };

    // Suppress accidental tile clicks right after dragging to pan or orbit
    const onClickCapture = (event: MouseEvent) => {
      if (didDragRef.current) {
        event.stopPropagation();
        event.preventDefault();
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('click', onClickCapture, true);

    return () => {
      if (wheelIdleTimer) clearTimeout(wheelIdleTimer);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('click', onClickCapture, true);
    };
  }, [applyOrbit, applyView, containerRef, is3D]);

  // Keyboard shortcuts: +, -, 0 (zoom) and Q, E, R (3D orbit)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
      if (document.querySelector('dialog[open]')) return;

      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        stepZoom(0.25);
      } else if (event.key === '-') {
        event.preventDefault();
        stepZoom(-0.25);
      } else if (event.key === '0') {
        event.preventDefault();
        resetZoom();
      } else if (is3D && (event.key === 'q' || event.key === 'Q')) {
        event.preventDefault();
        stepOrbit(-45, 0);
      } else if (is3D && (event.key === 'e' || event.key === 'E')) {
        event.preventDefault();
        stepOrbit(45, 0);
      } else if (is3D && (event.key === 'r' || event.key === 'R')) {
        event.preventDefault();
        resetOrbit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [is3D, stepZoom, resetZoom, stepOrbit, resetOrbit]);

  return {
    zoom,
    fit,
    home,
    resolvedOrbit,
    pan,
    orbit,
    isInteracting,
    isOrbiting,
    canPan: zoom > 1.01,
    stepZoom,
    resetZoom,
    stepOrbit,
    resetOrbit,
    focusTile,
  };
}
