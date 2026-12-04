import React, { useId, useState } from 'react';
import { MountainSnow, Plane, Rocket, Waves } from 'lucide-react';
import { SHOT_STYLES, type ShotStyle } from '@one-games/battleship-shared';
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

const styleDetails = {
  missile: { Icon: Rocket, label: { en: 'Missile', vi: 'Tên lửa', ko: '미사일', zh: '导弹' } },
  plane: { Icon: Plane, label: { en: 'Air drop', vi: 'Không kích', ko: '공중 투하', zh: '空投' } },
  iceberg: { Icon: MountainSnow, label: { en: 'Iceberg', vi: 'Núi băng', ko: '빙산', zh: '冰山' } },
  tsunami: { Icon: Waves, label: { en: 'Tsunami', vi: 'Sóng thần', ko: '쓰나미', zh: '海啸' } },
  orca: { Icon: OrcaIcon, label: { en: 'Orca', vi: 'Cá kình', ko: '범고래', zh: '虎鲸' } },
} as const;

export function shotStyleLabel(style: ShotStyle = 'missile') {
  return styleDetails[style].label;
}

const preferenceKey = 'one.fleet.shotStyle';

function readPreference(): ShotStyle {
  try {
    const saved = localStorage.getItem(preferenceKey);
    return SHOT_STYLES.find((style) => style === saved) ?? 'plane';
  } catch {
    return 'plane';
  }
}

export function useShotStyle(): [ShotStyle, (next: ShotStyle) => void] {
  const [value, setValue] = useState<ShotStyle>(readPreference);
  const choose = (next: ShotStyle) => {
    setValue(next);
    try {
      localStorage.setItem(preferenceKey, next);
    } catch {
      // Allow choosing a style even when browser storage is unavailable.
    }
  };
  return [value, choose];
}

interface ShotStylePickerProps {
  value: ShotStyle;
  onChange: (next: ShotStyle) => void;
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
          {SHOT_STYLES.map((id) => {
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
