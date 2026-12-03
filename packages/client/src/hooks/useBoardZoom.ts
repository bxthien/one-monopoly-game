import { useCallback, useEffect, useRef, useState } from 'react';
import { TILE_CENTER_PERCENT } from '../components/boardCoordinates.js';

export const MIN_BOARD_ZOOM = 0.75;
export const MAX_BOARD_ZOOM = 2.2;
export const MIN_BOARD_TILT = 15;
export const MAX_BOARD_TILT = 68;

export interface BoardOrbit {
  yaw: number;
  tilt: number;
}

interface UseBoardZoomOptions {
  containerRef: React.RefObject<HTMLElement | null>;
  is3D: boolean;
  onManualOverride?: () => void;
}

function readDefaultOrbit(el: HTMLElement | null): BoardOrbit {
  if (!el) return { yaw: -45, tilt: 46 };
  const slab = el.querySelector<HTMLElement>('.chart-slab') ?? el;
  const style = getComputedStyle(slab);
  const yaw = parseFloat(style.getPropertyValue('--board-yaw'));
  const tilt = parseFloat(style.getPropertyValue('--board-tilt'));
  return {
    yaw: Number.isFinite(yaw) ? yaw : -45,
    tilt: Number.isFinite(tilt) ? tilt : 46,
  };
}

export function useBoardZoom({ containerRef, is3D, onManualOverride }: UseBoardZoomOptions) {
  const [zoom, setZoomState] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [orbit, setOrbitState] = useState<BoardOrbit | null>(null);
  const [isInteracting, setIsInteracting] = useState(false);
  const [isOrbiting, setIsOrbiting] = useState(false);

  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const orbitRef = useRef<BoardOrbit | null>(null);
  const didDragRef = useRef(false);
  const onManualOverrideRef = useRef(onManualOverride);
  onManualOverrideRef.current = onManualOverride;

  const clampPan = useCallback((x: number, y: number, z: number) => {
    if (z <= 1.01) return { x: 0, y: 0 };
    const maxOffset = (z - 1) * 320;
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
    const current = orbitRef.current ?? readDefaultOrbit(containerRef.current);
    applyOrbit(current.yaw + deltaYaw, current.tilt + deltaTilt);
  }, [applyOrbit, containerRef, is3D]);

  const resetOrbit = useCallback(() => {
    setIsInteracting(false);
    setIsOrbiting(false);
    orbitRef.current = null;
    setOrbitState(null);
  }, []);

  const stepZoom = useCallback((delta: number) => {
    setIsInteracting(false);
    applyView(zoomRef.current + delta, panRef.current.x, panRef.current.y);
  }, [applyView]);

  const resetZoom = useCallback(() => {
    setIsInteracting(false);
    setIsOrbiting(false);
    onManualOverrideRef.current?.();
    orbitRef.current = null;
    setOrbitState(null);
    applyView(1, 0, 0);
  }, [applyView]);

  const focusTile = useCallback((tileId: number, options?: { keepZoom?: boolean; zoom?: number }) => {
    const coord = TILE_CENTER_PERCENT[tileId];
    if (!coord) return;
    setIsInteracting(false);
    const defaultZoom = options?.zoom ?? 1.55;
    const targetZoom =
      options?.keepZoom && zoomRef.current >= 1.2
        ? zoomRef.current
        : defaultZoom;
    const container = containerRef.current;
    const baseSize = container
      ? Math.min(container.clientWidth, container.clientHeight, 620)
      : 560;

    const nx = (coord.x - 50) / 100;
    const ny = (coord.y - 50) / 100;

    let screenX: number;
    let screenY: number;
    if (is3D) {
      const currentOrbit = orbitRef.current ?? readDefaultOrbit(container);
      const rad = (currentOrbit.yaw * Math.PI) / 180;
      const rx = nx * Math.cos(rad) - ny * Math.sin(rad);
      const ry = nx * Math.sin(rad) + ny * Math.cos(rad);
      screenX = rx * baseSize * 0.9;
      screenY = ry * baseSize * 0.9 * Math.cos((currentOrbit.tilt * Math.PI) / 180);
    } else {
      screenX = nx * baseSize;
      screenY = ny * baseSize;
    }

    applyView(targetZoom, -screenX * targetZoom, -screenY * targetZoom);
  }, [applyView, containerRef, is3D]);

  // Wheel zoom, pointer drag-to-pan, right-drag (or Shift/Alt+drag) 3D orbit, and two-finger pinch-to-zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let dragMode: 'none' | 'pan' | 'orbit' = 'none';
    let startX = 0;
    let startY = 0;
    let startPanX = 0;
    let startPanY = 0;
    let startYaw = -45;
    let startTilt = 46;
    let suppressContextMenu = false;
    let wheelIdleTimer: ReturnType<typeof setTimeout> | null = null;

    const activePointers = new Map<number, { x: number; y: number }>();
    let pinchStartDist = 0;
    let pinchStartZoom = 1;

    const onWheel = (event: WheelEvent) => {
      if ((event.target as HTMLElement | null)?.closest('.world-port-atlas')) return;
      // Require Ctrl (or Cmd on macOS / trackpad pinch) + scroll to zoom; let normal scroll pass through
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setIsInteracting(true);
      const step = event.deltaY < 0 ? 0.14 : -0.14;
      applyView(zoomRef.current + step, panRef.current.x, panRef.current.y);
      if (wheelIdleTimer) clearTimeout(wheelIdleTimer);
      wheelIdleTimer = setTimeout(() => setIsInteracting(false), 120);
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.chart-zoom-hud, .chart-fast-forward, .world-port-atlas')) return;

      // Right-click drag (or Shift/Alt + left-click drag) orbits the 3D board
      const wantsOrbit =
        is3D &&
        event.pointerType === 'mouse' &&
        (event.button === 2 || (event.button === 0 && (event.shiftKey || event.altKey)));

      if (wantsOrbit) {
        event.preventDefault();
        const current = orbitRef.current ?? readDefaultOrbit(el);
        dragMode = 'orbit';
        didDragRef.current = false;
        suppressContextMenu = event.button === 2;
        startX = event.clientX;
        startY = event.clientY;
        startYaw = current.yaw;
        startTilt = current.tilt;
        setIsInteracting(true);
        setIsOrbiting(true);
        return;
      }

      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        pinchStartZoom = zoomRef.current;
        dragMode = 'none';
        didDragRef.current = true;
        setIsInteracting(true);
        return;
      }

      if (event.button !== 0 && event.pointerType === 'mouse') return;
      dragMode = 'pan';
      didDragRef.current = false;
      startX = event.clientX;
      startY = event.clientY;
      startPanX = panRef.current.x;
      startPanY = panRef.current.y;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (dragMode === 'orbit') {
        const dx = event.clientX - startX;
        const dy = event.clientY - startY;
        if (Math.hypot(dx, dy) > 3) {
          didDragRef.current = true;
        }
        // Horizontal drag rotates 360° around Z; vertical drag tilts camera angle
        applyOrbit(startYaw - dx * 0.45, startTilt - dy * 0.35);
        return;
      }

      if (activePointers.has(event.pointerId)) {
        activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      }

      if (activePointers.size === 2 && pinchStartDist > 0) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const ratio = dist / pinchStartDist;
        applyView(pinchStartZoom * ratio, panRef.current.x, panRef.current.y);
        return;
      }

      if (dragMode !== 'pan') return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (Math.hypot(dx, dy) > 6 && zoomRef.current > 1.01) {
        if (!didDragRef.current) {
          onManualOverrideRef.current?.();
        }
        didDragRef.current = true;
        setIsInteracting(true);
        applyView(zoomRef.current, startPanX + dx, startPanY + dy);
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      activePointers.delete(event.pointerId);
      if (activePointers.size < 2) {
        pinchStartDist = 0;
      }
      if (dragMode !== 'none') {
        dragMode = 'none';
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
      if (suppressContextMenu || dragMode === 'orbit') {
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
        stepOrbit(-30, 0);
      } else if (is3D && (event.key === 'e' || event.key === 'E')) {
        event.preventDefault();
        stepOrbit(30, 0);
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
