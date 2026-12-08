import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Clock3, Flag, Layers3, Trophy, Waves, X, Zap } from 'lucide-react';
import { raceAwards, type RaceOptions, type RaceState } from '@one-games/harbor-race-shared';
import { useI18n } from '../../i18n/I18nContext.js';
import { word, type Key } from './words.js';

export function Modal({
  children,
  label,
  onCancel,
  className = '',
}: {
  children: ReactNode;
  label: string;
  onCancel?: () => void;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    const active = document.activeElement;
    if (el && !el.open) el.showModal();
    return () => {
      el?.close();
      if (active instanceof HTMLElement && active.isConnected) active.focus();
    };
  }, []);
  return (
    <dialog
      className={'hr-dialog ' + className}
      ref={dialog}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onCancel?.();
      }}
    >
      {children}
    </dialog>
  );
}

export function RaceOptionsEditor({
  options,
  onChange,
  disabled = false,
}: {
  options: RaceOptions;
  onChange: (o: RaceOptions) => void;
  disabled?: boolean;
}) {
  const { lang } = useI18n(),
    t = (k: Key) => word(lang, k);
  return (
    <div className="hr-options">
      <div className="hr-label">{t('mode')}</div>
      <div className="hr-pills hr-formats" role="group" aria-label={t('mode')}>
        {(['classic', 'quick'] as const).map((mode) => (
          <button
            type="button"
            disabled={disabled}
            key={mode}
            aria-pressed={options.mode === mode}
            onClick={() => onChange({ ...options, mode })}
          >
            {mode === 'classic' ? <Layers3 size={15} /> : <Zap size={15} />}
            <span>
              {t(mode)}{' '}
              <small>
                · {mode === 'classic' ? 4 : 2} {t('ships')}
              </small>
            </span>
          </button>
        ))}
      </div>
      <div className="hr-form-row">
        <label>
          {t('launchRule')}
          <select
            disabled={disabled}
            aria-label={t('launchRule')}
            data-testid="hr-opt-launch"
            value={options.launchRule ?? 'one-six'}
            onChange={(e) =>
              onChange({ ...options, launchRule: e.target.value as RaceOptions['launchRule'] })
            }
          >
            <option value="one-six">{t('oneOrSix')}</option>
            <option value="six">{t('sixOnly')}</option>
          </select>
        </label>
        <label>
          {t('dice')}
          <select
            disabled={disabled}
            aria-label={t('dice')}
            value={options.diceCount}
            onChange={(e) => onChange({ ...options, diceCount: Number(e.target.value) as 1 | 2 })}
          >
            <option value="1">{t('oneDie')}</option>
            <option value="2">{t('twoDice')}</option>
          </select>
        </label>
      </div>
      <div className="hr-form-row">
        <label>
          {t('boardEvents')}
          <select
            disabled={disabled}
            aria-label={t('boardEvents')}
            data-testid="hr-opt-events"
            value={options.boardEvents ? 'on' : 'off'}
            onChange={(e) => onChange({ ...options, boardEvents: e.target.value === 'on' })}
          >
            <option value="off">{t('eventsOff')}</option>
            <option value="on">{t('eventsOn')}</option>
          </select>
        </label>
        <label>
          {t('knockoutBonus')}
          <select
            disabled={disabled}
            aria-label={t('knockoutBonus')}
            data-testid="hr-opt-knockout"
            value={options.knockoutBonus !== false ? 'on' : 'off'}
            onChange={(e) => onChange({ ...options, knockoutBonus: e.target.value === 'on' })}
          >
            <option value="on">{t('bonusOn')}</option>
            <option value="off">{t('bonusOff')}</option>
          </select>
        </label>
      </div>
      <div className="hr-form-row">
        <label>
          {t('docking')}
          <select
            disabled={disabled}
            aria-label={t('docking')}
            value={options.finish}
            onChange={(e) =>
              onChange({ ...options, finish: e.target.value as RaceOptions['finish'] })
            }
          >
            <option value="exact">{t('exact')}</option>
            <option value="bounce">{t('bounce')}</option>
          </select>
        </label>
      </div>
    </div>
  );
}

const points: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
const diceTurns = [
  'rotateY(0deg)',
  'rotateY(-90deg)',
  'rotateX(-90deg)',
  'rotateX(90deg)',
  'rotateY(90deg)',
  'rotateY(180deg)',
];
export function RollDice({ values, rolling }: { values: number[]; rolling: boolean }) {
  const { lang } = useI18n();
  return (
    <div
      aria-label={word(lang, 'dice') + ' ' + values.join(' + ')}
      className={'hr-dice' + (rolling ? ' is-rolling' : '')}
    >
      {values.map((v, i) => (
        <div
          aria-hidden="true"
          className="hr-die"
          key={i}
          style={{ '--die-turn': diceTurns[v - 1] ?? diceTurns[0] } as CSSProperties}
        >
          {diceTurns.map((_, faceIndex) => (
            <span key={faceIndex} className={'hr-die-face hr-die-face-' + (faceIndex + 1)}>
              {Array.from({ length: 9 }, (_, j) => (
                <i key={j} className={points[faceIndex + 1].includes(j) ? 'pip' : ''} />
              ))}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
export function Timer({ deadline }: { deadline: number | null }) {
  const { lang } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!deadline) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [deadline]);
  const secs = Math.max(0, Math.ceil(((deadline ?? now) - now) / 1000));
  return (
    <span
      className={'hr-timer' + (secs <= 5 ? ' urgent' : '')}
      aria-label={word(lang, 'timer') + ' ' + secs}
    >
      <Clock3 size={13} />
      {String(Math.floor(secs / 60)).padStart(2, '0')}:{String(secs % 60).padStart(2, '0')}
    </span>
  );
}

export function Victory({
  state,
  again,
  exit,
  onClose,
  voted,
}: {
  state: RaceState;
  again: () => void;
  exit: () => void;
  onClose: () => void;
  voted: boolean;
}) {
  const { lang } = useI18n(),
    t = (k: Key) => word(lang, k);
  const winner = state.players.find((p) => p.id === state.winnerId);
  const awards = raceAwards(state);
  const titles: Record<string, Key> = {
    'most-knockouts': 'most',
    'wave-rider': 'rider',
    'storm-survivor': 'survivor',
  };
  return (
    <Modal label={t('finish')} onCancel={onClose} className="hr-victory">
      <button className="hr-x" onClick={onClose} aria-label={t('close')}>
        <X size={18} />
      </button>
      <div className="hr-cup">
        <Trophy size={29} />
      </div>
      <p className="hr-eyebrow">{t('finish')}</p>
      <h2>{word(lang, 'won', { name: winner?.name ?? '' })}</h2>
      <ul className="hr-awards">
        {awards.map((a, i) => (
          <li key={a.id}>
            {i === 0 ? <Flag /> : i === 1 ? <Waves /> : <Zap />}
            <div>
              <b>{t(titles[a.id])}</b>
              <span>
                {a.playerIds
                  .map((id) => state.players.find((p) => p.id === id)?.name)
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </span>
            </div>
            <strong>{a.score}</strong>
          </li>
        ))}
      </ul>
      <button className="hr-primary" onClick={again} disabled={voted}>
        {voted ? t('voted') : t('again')}
        <Flag size={17} />
      </button>
      <button className="hr-link" onClick={exit}>
        {t('exit')}
      </button>
    </Modal>
  );
}
