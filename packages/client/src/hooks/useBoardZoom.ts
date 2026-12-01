import { useCallback, useEffect, useRef, useState } from 'react';
import { TILE_CENTER_PERCENT } from '../components/boardCoordinates.js';

export const MIN_BOARD_ZOOM = 0.75;
export const MAX_BOARD_ZOOM = 2.2;

interface UseBoardZoomOptions {
  containerRef: React.RefObject<HTMLElement | null>;
  is3D: boolean;
  onManualOverride?: () => void;
}

export function useBoardZoom({ containerRef, is3D, onManualOverride }: UseBoardZoomOptions) {
  const [zoom, setZoomState] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isInteracting, setIsInteracting] = useState(false);

  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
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

  const stepZoom = useCallback((delta: number) => {
    setIsInteracting(false);
    applyView(zoomRef.current + delta, panRef.current.x, panRef.current.y);
  }, [applyView]);

  const resetZoom = useCallback(() => {
    setIsInteracting(false);
    onManualOverrideRef.current?.();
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
      // Project through rotateZ(-45deg) then rotateX(46deg)
      const rad = -Math.PI / 4;
      const rx = nx * Math.cos(rad) - ny * Math.sin(rad);
      const ry = nx * Math.sin(rad) + ny * Math.cos(rad);
      screenX = rx * baseSize * 0.9;
      screenY = ry * baseSize * 0.9 * Math.cos((46 * Math.PI) / 180);
    } else {
      screenX = nx * baseSize;
      screenY = ny * baseSize;
    }

    applyView(targetZoom, -screenX * targetZoom, -screenY * targetZoom);
  }, [applyView, containerRef, is3D]);

  // Wheel zoom, pointer drag-to-pan, and two-finger pinch-to-zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startPanX = 0;
    let startPanY = 0;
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

      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        pinchStartZoom = zoomRef.current;
        dragging = false;
        didDragRef.current = true;
        setIsInteracting(true);
        return;
      }

      if (event.button !== 0 && event.pointerType === 'mouse') return;
      dragging = true;
      didDragRef.current = false;
      startX = event.clientX;
      startY = event.clientY;
      startPanX = panRef.current.x;
      startPanY = panRef.current.y;
    };

    const onPointerMove = (event: PointerEvent) => {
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

      if (!dragging) return;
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
      if (dragging) {
        dragging = false;
        setIsInteracting(false);
        setTimeout(() => {
          didDragRef.current = false;
        }, 0);
      }
    };

    // Suppress accidental tile clicks right after dragging to pan
    const onClickCapture = (event: MouseEvent) => {
      if (didDragRef.current) {
        event.stopPropagation();
        event.preventDefault();
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('click', onClickCapture, true);

    return () => {
      if (wheelIdleTimer) clearTimeout(wheelIdleTimer);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('click', onClickCapture, true);
    };
  }, [applyView, containerRef]);

  // Keyboard shortcuts: +, -, 0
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
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepZoom, resetZoom]);

  return {
    zoom,
    pan,
    isInteracting,
    canPan: zoom > 1.01,
    stepZoom,
    resetZoom,
    focusTile,
  };
}
