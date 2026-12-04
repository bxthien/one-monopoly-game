import React, { useEffect, useRef, useState } from 'react';
import { Check, Maximize2, Rotate3D, X } from 'lucide-react';
import type { CrewId } from '@one-games/battleship-shared';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';

const crewList: CrewId[] = ['kitt', 'brine'];
const officers = {
  kitt: {
    name: 'Kitt',
    role: { en: 'Signal officer', vi: 'Sĩ quan thông tin', ko: '통신 장교', zh: '通信官' },
  },
  brine: {
    name: 'Brine',
    role: { en: 'Harbor master', vi: 'Cảng trưởng', ko: '항만장', zh: '港务长' },
  },
};
function portrait(crew: CrewId) {
  return `/battleship/crew/${crew}.webp`;
}

function CrewViewer({ crew, close }: { crew: CrewId; close: () => void }) {
  const { pick } = useBattleshipText();
  const dialog = useRef<HTMLDialogElement>(null);
  const [viewer, setViewer] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const model = useRef<HTMLElement>(null);
  const officer = officers[crew];
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    let active = true;
    if (window.WebGL2RenderingContext) {
      import('@google/model-viewer')
        .then(() => {
          if (active) setViewer(true);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      element.close();
    };
  }, []);
  useEffect(() => {
    const element = model.current;
    if (!element) return;
    const ready = () => setLoaded(true);
    const fail = () => {
      setViewer(false);
      setLoaded(false);
    };
    element.addEventListener('load', ready);
    element.addEventListener('error', fail);
    element.setAttribute('src', `/battleship/crew/${crew}.glb`);
    return () => {
      element.removeEventListener('load', ready);
      element.removeEventListener('error', fail);
    };
  }, [viewer, crew]);
  return (
    <dialog
      ref={dialog}
      className="dock-crew-dialog"
      aria-label={officer.name}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dock-inspect-heading">
        <div>
          <small>{pick(officer.role)}</small>
          <h2>{officer.name}</h2>
        </div>
        <button
          type="button"
          className="dock-icon"
          onClick={close}
          aria-label={pick({ en: 'Close', vi: 'Đóng', ko: '닫기', zh: '关闭' })}
        >
          <X size={19} />
        </button>
      </div>
      <div className={'dock-inspect-model dock-' + crew}>
        {!loaded && <img src={portrait(crew)} alt={officer.name} />}
        {viewer &&
          React.createElement(
            'model-viewer',
            {
              ref: model,
              alt: officer.name,
              'camera-controls': '',
              'disable-pan': '',
              'touch-action': 'pan-y',
              'shadow-intensity': '0.8',
              'camera-orbit': '12deg 78deg auto',
              'interaction-prompt': 'none',
              loading: 'eager',
              style: { opacity: loaded ? 1 : 0, pointerEvents: loaded ? 'auto' : 'none' },
            },
            <span slot="pan-target" aria-hidden="true" style={{ pointerEvents: 'none' }} />
          )}
      </div>
      {loaded && (
        <p>
          <Rotate3D size={16} />
          {pick({
            en: 'Drag to turn the figure',
            vi: 'Kéo để xoay mô hình',
            ko: '드래그하여 모형 회전',
            zh: '拖动以旋转模型',
          })}
        </p>
      )}
    </dialog>
  );
}

export function CrewBadge({ crew, name }: { crew: CrewId; name: string }) {
  const [open, setOpen] = useState(false);
  const { pick } = useBattleshipText();
  return (
    <>
      <button
        type="button"
        className={'dock-badge dock-' + crew}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`${name} · ${officers[crew].name}`}
      >
        <img src={portrait(crew)} alt="" />
        <span>
          <small>{pick(officers[crew].role)}</small>
          <strong>{name}</strong>
        </span>
        <Maximize2 size={12} />
      </button>
      {open && <CrewViewer crew={crew} close={() => setOpen(false)} />}
    </>
  );
}

export function CrewPicker({ value, choose }: { value: CrewId; choose: (crew: CrewId) => void }) {
  const { pick } = useBattleshipText();
  const [inspecting, setInspecting] = useState<CrewId | null>(null);
  return (
    <section className="dock-card dock-crew-card">
      <div className="dock-section-heading">
        <h2>
          {pick({ en: 'Your captain', vi: 'Thuyền trưởng', ko: '나의 함장', zh: '你的舰长' })}
        </h2>
      </div>
      <div className="dock-crew-list">
        {crewList.map((id) => {
          const officer = officers[id];
          const selected = id === value;
          return (
            <div key={id} className={'dock-candidate dock-' + id} data-selected={selected}>
              <button
                type="button"
                className="dock-pick"
                data-testid={'crew-' + id}
                aria-pressed={selected}
                onClick={() => choose(id)}
              >
                <img src={portrait(id)} alt="" />
                <span className="dock-choice-mark">{selected && <Check size={12} />}</span>
                <span className="dock-character-caption">
                  <strong>{officer.name}</strong>
                  <small>{pick(officer.role)}</small>
                </span>
              </button>
              <button
                type="button"
                className="dock-inspect-btn"
                onClick={() => setInspecting(id)}
                aria-haspopup="dialog"
                aria-label={pick({
                  en: 'Inspect ' + officer.name,
                  vi: 'Xem ' + officer.name,
                  ko: officer.name + ' 살펴보기',
                  zh: '查看 ' + officer.name,
                })}
              >
                <Maximize2 size={13} />
              </button>
            </div>
          );
        })}
      </div>
      {inspecting && <CrewViewer crew={inspecting} close={() => setInspecting(null)} />}
    </section>
  );
}
