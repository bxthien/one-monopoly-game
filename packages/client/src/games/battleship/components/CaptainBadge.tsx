import React, { useEffect, useId, useRef, useState } from 'react';
import { Box, X } from 'lucide-react';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';

type Captain = 'mira' | 'rook';

const profiles = {
  mira: {
    name: 'Mira',
    specialty: {
      en: 'Harbor navigator',
      vi: 'Hoa tiêu cảng',
      ko: '항만 도선사',
      zh: '港口引航员',
    },
  },
  rook: {
    name: 'Rook',
    specialty: {
      en: 'Convoy commander',
      vi: 'Chỉ huy đoàn tàu',
      ko: '선단 지휘관',
      zh: '船队指挥官',
    },
  },
};

function CaptainModel({ kind, label }: { kind: Captain; label: string }) {
  const mount = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const poster = `/models/battleship/${kind}.webp`;

  useEffect(() => {
    const node = mount.current;
    if (!node || !window.WebGL2RenderingContext) return;
    let disposed = false;

    void import('@google/model-viewer').then(() => {
      if (disposed) return;
      const viewer = document.createElement('model-viewer');
      viewer.setAttribute('src', `/models/battleship/${kind}.glb`);
      viewer.setAttribute('alt', label);
      viewer.setAttribute('loading', 'eager');
      viewer.setAttribute('camera-controls', '');
      viewer.setAttribute('disable-pan', '');
      viewer.setAttribute('disable-zoom', '');
      viewer.setAttribute('camera-orbit', '24deg 73deg auto');
      viewer.setAttribute('interaction-prompt', 'none');
      viewer.setAttribute('touch-action', 'pan-y');
      viewer.setAttribute('environment-image', 'neutral');
      viewer.setAttribute('shadow-intensity', '0.65');
      viewer.inert = true;
      viewer.addEventListener('load', () => {
        if (disposed) return;
        viewer.inert = false;
        setReady(true);
      });
      viewer.addEventListener('error', () => {
        if (disposed) return;
        viewer.inert = true;
        setReady(false);
      });
      node.append(viewer);
    }).catch(() => {
      // Keep the rendered portrait when 3D viewing is unavailable.
    });

    return () => {
      disposed = true;
      node.replaceChildren();
    };
  }, [kind, label]);

  return (
    <div className="bs-captain-model">
      {!ready && <img src={poster} alt={label} />}
      <div ref={mount} className="bs-captain-model-slot" data-ready={ready} />
    </div>
  );
}

export function CaptainBadge({ kind, player }: { kind: Captain; player: string }) {
  const { pick } = useBattleshipText();
  const [inspecting, setInspecting] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { name, specialty } = profiles[kind];
  const title = pick({ en: `Commander ${name}`, vi: `Chỉ huy ${name}`, ko: `${name} 사령관`, zh: `${name} 指挥官` });
  const close = pick({ en: 'Close', vi: 'Đóng', ko: '닫기', zh: '关闭' });

  return (
    <>
      <button
        type="button"
        className={`bs-captain-badge bs-captain-${kind}`}
        aria-label={`${player} · ${title}`}
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          setInspecting(true);
        }}
      >
        <img src={`/models/battleship/${kind}.webp`} alt="" width="48" height="48" />
        <span className="bs-captain-names">
          <strong>{player}</strong>
          <small>{title}</small>
        </span>
        <Box size={14} aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className={`bs-captain-dialog bs-captain-${kind}`}
        onClose={() => setInspecting(false)}
      >
        <div className="bs-captain-dialog-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            <p>{pick(specialty)}</p>
          </div>
          <button type="button" aria-label={close} onClick={() => dialog.current?.close()}>
            <X size={19} />
          </button>
        </div>
        {inspecting && <CaptainModel kind={kind} label={title} />}
      </dialog>
    </>
  );
}
