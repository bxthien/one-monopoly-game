import React, { useLayoutEffect, useRef, useState } from 'react';
import type { VesselToken } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { getTokenLocalized } from './TokenBadge.js';

function tokenAsset(token: VesselToken, extension: 'webp' | 'glb') {
  return `/models/tokens/${token.toLowerCase().replaceAll('_', '-')}.${extension}`;
}

export const tokenPosterUrl = (token: VesselToken) => tokenAsset(token, 'webp');

export const VESSEL_CONTEXT_LOST = 'one-vessel-context-lost';

let rendererReady: Promise<boolean> | undefined;

async function loadRenderer() {
  if (!window.customElements || !window.WebGL2RenderingContext) return false;
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) return false;
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  await import('@google/model-viewer');
  // Prevent model-viewer from downscaling small board pawn canvases to 0.5x
  const mvCtor = window.customElements.get('model-viewer') as (CustomElementConstructor & { minimumRenderScale?: number }) | undefined;
  if (mvCtor && 'minimumRenderScale' in mvCtor) {
    mvCtor.minimumRenderScale = 1;
  }
  return true;
}

export function loadVesselRenderer() {
  return rendererReady ??= loadRenderer().catch(() => false);
}

interface Props {
  token: VesselToken;
  interactive?: boolean;
  idle: boolean;
  cameraOrbit?: string;
  exposure?: number;
}

export const TokenModel: React.FC<Props> = ({ token, interactive = false, cameraOrbit, exposure, idle }) => {
  const { lang, pick } = useI18n();
  const slot = useRef<HTMLSpanElement>(null);
  const viewerRef = useRef<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const { label, desc } = getTokenLocalized(token, lang);
  const rotateHint = pick({
    en: 'Drag or use arrow keys to rotate.',
    vi: 'Kéo hoặc dùng phím mũi tên để xoay.',
    ko: '드래그하거나 화살표 키로 회전하세요.',
    zh: '拖动或使用方向键旋转。',
  });
  const interactiveAlt = `${label}. ${desc}. ${rotateHint}`;

  // Mount ONE persistent <model-viewer> per TokenModel instance instead of tearing down WebGL on token switch
  useLayoutEffect(() => {
    const mount = slot.current!;
    let alive = true;

    void loadVesselRenderer().then((supported) => {
      if (!alive) return;
      if (!supported) {
        setWebglUnsupported(true);
        return;
      }

      const viewer = document.createElement('model-viewer') as HTMLElement & {
        inert: boolean;
        availableAnimations?: string[];
        play?: () => void;
        pause?: () => void;
        currentTime?: number;
        jumpCameraToGoal?: () => void;
      };
      viewer.setAttribute('loading', 'eager');
      viewer.setAttribute('animation-name', 'Idle');
      viewer.setAttribute('camera-orbit', mount.dataset.orbit ?? '30deg 62deg auto');
      if (mount.dataset.orbit) viewer.setAttribute('interpolation-decay', '30');
      viewer.setAttribute('environment-image', 'neutral');
      viewer.setAttribute('shadow-intensity', mount.dataset.orbit ? '0' : '0.6');
      if (mount.dataset.exposure !== undefined) viewer.setAttribute('exposure', mount.dataset.exposure);
      viewer.setAttribute('interaction-prompt', 'none');
      if (interactive) {
        viewer.setAttribute('camera-controls', '');
        viewer.setAttribute('disable-pan', '');
        viewer.setAttribute('disable-zoom', '');
        viewer.setAttribute('disable-tap', '');
        viewer.setAttribute('touch-action', 'pan-y');
      }

      viewer.inert = true;
      viewer.addEventListener('load', () => {
        if (!alive) return;
        viewer.inert = !interactive;
        setReady(true);
      });
      viewer.addEventListener('error', (event) => {
        if (!alive) return;
        if (event instanceof CustomEvent && event.detail?.type === 'webglcontextlost') {
          window.dispatchEvent(new Event(VESSEL_CONTEXT_LOST));
        }
        viewer.inert = true;
        setReady(false);
      });

      const currentSrc = mount.dataset.src;
      const currentAlt = mount.dataset.alt;
      if (currentSrc) viewer.setAttribute('src', currentSrc);
      if (currentAlt) viewer.setAttribute('alt', currentAlt);

      viewerRef.current = viewer;
      mount.append(viewer);
    });

    return () => {
      alive = false;
      viewerRef.current = null;
      mount.replaceChildren();
    };
  }, [interactive]);

  // Smoothly swap the GLB src on the existing <model-viewer> when switching tokens
  useLayoutEffect(() => {
    const src = tokenAsset(token, 'glb');
    const alt = interactive ? interactiveAlt : label;
    const mount = slot.current;
    if (mount) {
      mount.dataset.src = src;
      mount.dataset.alt = alt;
    }
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (viewer.getAttribute('src') !== src) {
      setReady(false);
      viewer.setAttribute('alt', alt);
      viewer.setAttribute('src', src);
    } else if (viewer.getAttribute('alt') !== alt) {
      viewer.setAttribute('alt', alt);
    }
  }, [token, interactive, label, interactiveAlt]);

  useLayoutEffect(() => {
    const viewer = viewerRef.current as (HTMLElement & {
      availableAnimations?: string[];
      play?: () => void;
      pause?: () => void;
      currentTime?: number;
    }) | null;
    if (!ready || !viewer?.availableAnimations?.includes('Idle')) return;
    if (idle) {
      viewer.play?.();
    } else {
      viewer.pause?.();
      viewer.currentTime = 0;
    }
  }, [idle, ready, token]);

  useLayoutEffect(() => {
    if (!cameraOrbit) return;
    const viewer = viewerRef.current as (HTMLElement & { jumpCameraToGoal?: () => void }) | null;
    if (!viewer) return;
    viewer.setAttribute('camera-orbit', cameraOrbit);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) viewer.jumpCameraToGoal?.();
  }, [cameraOrbit]);

  useLayoutEffect(() => {
    if (exposure !== undefined) viewerRef.current?.setAttribute('exposure', String(exposure));
  }, [exposure]);

  // In interactive Lobby preview, stay pure 3D (only render 2D poster if WebGL2 is unsupported)
  const showPosterFallback = webglUnsupported || !interactive;

  return (
    <span
      className={interactive ? 'token-model token-model-interactive' : 'token-model'}
      data-ready={ready ? '' : undefined}
      aria-hidden={interactive ? undefined : true}
    >
      {showPosterFallback && (
        <img src={tokenPosterUrl(token)} alt={interactive ? `${label}. ${desc}.` : ''} draggable={false} />
      )}
      <span
        ref={slot}
        data-src={tokenAsset(token, 'glb')}
        data-alt={interactive ? interactiveAlt : label}
        data-orbit={cameraOrbit}
        data-exposure={exposure}
      />
    </span>
  );
};
