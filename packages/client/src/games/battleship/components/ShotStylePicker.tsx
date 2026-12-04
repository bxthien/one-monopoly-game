import React, { useId, useState } from 'react';
import { MountainSnow, Plane, Rocket, Shuffle, Waves } from 'lucide-react';
import { AIRCRAFT_TYPES, SHOT_STYLES, type AircraftChoice, type ShotStyle, type ShotStyleChoice } from '@one-games/battleship-shared';
import { aircraftArt, aircraftNames, aircraftViewBox } from './aircraftArt.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import './shotStylePicker.css';

function OrcaIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M2.5 14.8c1.7-2.3 4.3-4 7.4-4.6l2-5.1c1.2 1.5 1.9 3.1 2 5.2 2.3.2 3.9 1.1 5.2 2.3l3-1.6-.6 3.1.6 2.5-3-1.4c-2.7 2.1-6.1 3.2-9.8 3-2.9-.2-5.1-1.3-6.8-3.4Z" />
      <path d="M4.8 15.5c2.1.1 3.5-.6 5-1.8m-2.3-1 .8-.4" />
    </svg>
  );
}

function MegalodonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m2 10 4 2c2-2 4-3 6-3l1-5 3 5c2 .4 4.3 1.5 6 3.5l-6 1 4 2.3c-2 1.8-5.5 2.6-8.1 1.7L8 20l.8-3.7L6 15l-4 3 1.2-4Z" />
      <path d="m17.6 13.4.8 1.1.6-1.4" />
      <circle cx="18" cy="11.4" r=".65" fill="currentColor" stroke="none" />
    </svg>
  );
}

const choices = ['random', ...SHOT_STYLES] as const;
const styleDetails = {
  random: { Icon: Shuffle, label: { en: 'Random', vi: 'Ngẫu nhiên', ko: '무작위', zh: '随机' } },
  missile: { Icon: Rocket, label: { en: 'Missile', vi: 'Tên lửa', ko: '미사일', zh: '导弹' } },
  plane: { Icon: Plane, label: { en: 'Air drop', vi: 'Không kích', ko: '공중 투하', zh: '空投' } },
  iceberg: { Icon: MountainSnow, label: { en: 'Iceberg', vi: 'Núi băng', ko: '빙산', zh: '冰山' } },
  tsunami: { Icon: Waves, label: { en: 'Tsunami', vi: 'Sóng thần', ko: '쓰나미', zh: '海啸' } },
  orca: { Icon: OrcaIcon, label: { en: 'Orca', vi: 'Cá kình', ko: '범고래', zh: '虎鲸' } },
  megalodon: {
    Icon: MegalodonIcon,
    label: { en: 'Megalodon', vi: 'Megalodon', ko: '메갈로돈', zh: '巨齿鲨' },
  },
} as const;

export function shotStyleLabel(style: ShotStyle = 'missile') {
  return styleDetails[style].label;
}

const aircraftChoices = ['auto', ...AIRCRAFT_TYPES] as const;

function useSavedChoice<T extends string>(key: string, options: readonly T[], fallback: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return options.find((id) => id === saved) ?? fallback;
    } catch {
      return fallback;
    }
  });
  return [value, (next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // The current match can still use the choice when storage is unavailable.
    }
  }];
}

export function useShotStyle() {
  return useSavedChoice('one.fleet.shotStyle', choices, 'plane');
}

export function useAircraftChoice() {
  return useSavedChoice('one.fleet.aircraft', aircraftChoices, 'auto');
}

export function AircraftPicker({ value, onChange }: { value: AircraftChoice; onChange: (id: AircraftChoice) => void }) {
  const { pick } = useBattleshipText();
  const groupName = useId();
  const title = pick({ en: 'Aircraft', vi: 'Máy bay', ko: '항공기', zh: '飞机' });
  const auto = pick({ en: 'Auto', vi: 'Tự động', ko: '자동', zh: '自动' });
  return (
    <fieldset className="naval-shot-picker naval-aircraft-picker" data-testid="bs-aircraft-picker">
      <legend className="sr-only">{title}</legend>
      <div className="naval-aircraft-row">
        <span className="naval-shot-picker-title" aria-hidden="true">{title}</span>
        <div className="naval-aircraft-options">
          {aircraftChoices.map((id) => (
            <label className="naval-shot-option" key={id}>
              <input
                type="radio"
                name={groupName}
                value={id}
                checked={value === id}
                onChange={() => onChange(id)}
                data-testid={`bs-aircraft-${id}`}
              />
              <span className="naval-shot-chip naval-aircraft-chip">
                {id === 'auto' ? <Shuffle aria-hidden="true" /> : (
                  <svg viewBox={aircraftViewBox} aria-hidden="true" focusable="false">
                    {aircraftArt[id].map(({ d, fill }) => <path key={d} d={d} fill={fill} />)}
                  </svg>
                )}
                {id === 'auto' ? auto : aircraftNames[id]}
              </span>
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  );
}

interface ShotStylePickerProps {
  value: ShotStyleChoice;
  onChange: (next: ShotStyleChoice) => void;
}

export function ShotStylePicker({ value, onChange }: ShotStylePickerProps) {
  const { pick } = useBattleshipText();
  const groupName = useId();
  const title = pick({ en: 'Shot style', vi: 'Kiểu bắn', ko: '사격 효과', zh: '射击效果' });
  return (
    <fieldset className="naval-shot-picker" data-testid="bs-shot-style-picker">
      <legend className="sr-only">{title}</legend>
      <div className="naval-shot-picker-row">
        <span className="naval-shot-picker-title" aria-hidden="true">
          {title}
        </span>
        <div className="naval-shot-options">
          {choices.map((id) => {
            const { Icon, label } = styleDetails[id];
            return (
              <label key={id} className="naval-shot-option" data-style={id}>
                <input
                  type="radio"
                  name={groupName}
                  value={id}
                  checked={value === id}
                  onChange={() => onChange(id)}
                  data-testid={`bs-shot-style-${id}`}
                />
                <span className="naval-shot-chip">
                  <Icon aria-hidden="true" focusable="false" />
                  {pick(label)}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </fieldset>
  );
}
