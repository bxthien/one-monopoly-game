import { Anchor, ArrowRight, Bot, Check, Compass, Ship, Users, Waves } from 'lucide-react';
import { VESSELS, type CargoMode, type VesselId } from './spec.js';
import type { Translate } from './words.js';

export const representatives = {
  pilot: '/models/tokens/pilot-boat.webp',
  tug: '/models/storm/harbor-tug.webp',
  barge: '/models/tokens/bunker-barge.webp',
  crane: '/models/tokens/gantry-crane.webp',
};
export type Avatar = keyof typeof representatives;
export interface Setup {
  mode: CargoMode;
  vessel: VesselId;
  difficulty: 'cadet' | 'captain';
  dynamicSwell: boolean;
  avatars: [Avatar, Avatar];
}
export const defaultSetup: Setup = {
  mode: 'solo',
  vessel: 'magenta',
  difficulty: 'captain',
  dynamicSwell: false,
  avatars: ['pilot', 'tug'],
};
const vesselImages: Record<VesselId, string> = {
  magenta: '/models/tokens/one-magenta.webp',
  apus: '/models/tokens/one-apus.webp',
  feeder: '/images/cargo-balance-feeder.webp',
};
const icons = { solo: Compass, local: Users, ai: Bot };
export function VoyageSetup({
  setup,
  onChange,
  onStart,
  t,
}: {
  setup: Setup;
  onChange: (s: Setup) => void;
  onStart: () => void;
  t: Translate;
}) {
  function chooseAvatar(seat: number, id: Avatar) {
    const avatars: [Avatar, Avatar] = [...setup.avatars];
    if (avatars[1 - seat] === id) avatars[1 - seat] = avatars[seat];
    avatars[seat] = id;
    onChange({ ...setup, avatars });
  }
  return (
    <main className="cb-setup">
      <section className="cb-cover">
        <img src="/images/cargo-balance-cover.webp" alt="" />
        <div className="cb-cover-fade" />
        <div className="cb-cover-text">
          <span className="cb-cover-icon">
            <Anchor size={22} />
          </span>
          <h1>{t('title')}</h1>
          <p>{t('brief')}</p>
        </div>
      </section>
      <section className="cb-setup-sheet">
        <div className="cb-sheet-heading">
          <span className="cb-sheet-icon">
            <Compass size={22} />
          </span>
          <h2>{t('setup')}</h2>
        </div>
        <div className="cb-field-title">{t('mode')}</div>
        <div className="cb-mode-picker" role="group" aria-label={t('mode')}>
          {(['solo', 'local', 'ai'] as const).map((mode) => {
            const Icon = icons[mode];
            return (
              <button
                data-testid={'cb-mode-' + mode}
                type="button"
                key={mode}
                aria-pressed={setup.mode === mode}
                onClick={() => onChange({ ...setup, mode })}
              >
                <Icon size={16} />
                {t(mode)}
              </button>
            );
          })}
        </div>
        <p className="cb-mode-help">
          {t(setup.mode === 'solo' ? 'soloHelp' : setup.mode === 'local' ? 'localHelp' : 'aiHelp')}
        </p>
        {setup.mode === 'ai' && (
          <div className="cb-level">
            <span>{t('difficulty')}</span>
            <div role="group" aria-label={t('difficulty')}>
              {(['cadet', 'captain'] as const).map((difficulty) => (
                <button
                  data-testid={'cb-difficulty-' + difficulty}
                  key={difficulty}
                  aria-pressed={setup.difficulty === difficulty}
                  onClick={() => onChange({ ...setup, difficulty })}
                >
                  {t(difficulty)}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="cb-field-title">{t('vessel')}</div>
        <div className="cb-vessel-picker" role="group" aria-label={t('vessel')}>
          {(['magenta', 'apus', 'feeder'] as const).map((id) => (
            <button
              type="button"
              data-testid={'cb-vessel-' + id}
              key={id}
              aria-pressed={id === setup.vessel}
              onClick={() => onChange({ ...setup, vessel: id })}
            >
              <span className={'cb-vessel-photo cb-vessel-' + id}>
                <img src={vesselImages[id]} alt="" />
              </span>
              <b>{t(id)}</b>
              <small>
                {VESSELS[id].bays} × {VESSELS[id].lanes} <span>·</span>{' '}
                {VESSELS[id].scoreMultiplier}×
              </small>
              {id === setup.vessel && <Check className="cb-chosen" size={12} />}
            </button>
          ))}
        </div>
        <div className="cb-avatar-picker">
          {(setup.mode === 'local' ? [0, 1] : [0]).map((seat) => (
            <div className="cb-avatar-group" key={seat}>
              <div>
                <span className="cb-field-title">
                  {t(setup.mode === 'local' ? (seat ? 'seat2' : 'seat1') : 'avatar')}
                </span>
                <small>{t(setup.avatars[seat])}</small>
              </div>
              <div
                role="group"
                aria-label={t(setup.mode === 'local' ? (seat ? 'seat2' : 'seat1') : 'avatar')}
              >
                {(Object.keys(representatives) as Avatar[]).map((id) => (
                  <button
                    type="button"
                    key={id}
                    data-testid={seat ? 'cb-avatar-2-' + id : 'cb-avatar-' + id}
                    aria-pressed={setup.avatars[seat] === id}
                    title={t(id)}
                    aria-label={t(id)}
                    onClick={() => chooseAvatar(seat, id)}
                  >
                    <img alt="" src={representatives[id]} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        {setup.mode !== 'solo' && (
          <label className="cb-swell-setting">
            <Waves size={18} />
            <span>
              <b>{t('dynamic')}</b>
              <small>{t('dynamicHelp')}</small>
            </span>
            <input
              data-testid="cb-swell"
              type="checkbox"
              checked={setup.dynamicSwell}
              onChange={(e) => onChange({ ...setup, dynamicSwell: e.target.checked })}
            />
          </label>
        )}
        <button className="cb-launch cb-primary" data-testid="cb-start" onClick={onStart}>
          <Ship size={17} />
          <span>{t('start')}</span>
          <ArrowRight size={17} />
        </button>
      </section>
    </main>
  );
}
