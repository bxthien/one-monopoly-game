import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Fish, MountainSnow, Plane, Rocket, Shuffle, Waves } from 'lucide-react';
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

function OctopusIcon() {
  return (
    <svg viewBox="0 0 28 26" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M7.8 13c-.7-1.2-1-2.6-.6-4.2C7.9 5.4 10.7 3 14 3s6.2 2.4 6.9 5.8c.3 1.4.2 2.8-.6 4.2" fill="currentColor" fillOpacity=".36" />
      <path d="M8.8 11.3c-2.6.4-1.9 4.8-4.6 4.8-1.1 0-1.6-1-1.4-1.8m8 0c-2.5 1.7-.3 6.7-4.2 6.7-1.3 0-1.9-.8-1.9-1.6M13 15c-.2 2.4 1.3 6.1-1.5 8m4.4-8c.6 2.3-1.1 5.6 1.2 7.1m.7-8c2.9.7 1.1 6.4 4.6 6.4 1.2 0 2-.9 2-1.8m-4.7-7.2c2.4.4 2.1 4.6 4.5 4.6.9 0 1.6-.8 1.6-1.6" />
      <path d="m10.2 9.1 2 .8m3.7 0 1.9-.8" />
    </svg>
  );
}

function PirateIcon() {
  return (
    <svg viewBox="0 0 26 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12.5 2v14m.2-13.4c3.1-1.1 4.3 1.9 7 .6l-.6 4.5c-2.9 1.1-4.2-1.8-6.4-.7Z" />
      <path d="M11 7c-1.4 4-4.2 6.7-7.5 8.1 2.2.3 4.9.4 7.5-.2Zm3 1.8 4.5 5.5-4.8.6Z" fill="currentColor" fillOpacity=".42" />
      <path d="m2.4 17.6 5.7 1 9.6-.6 5.8-2.6-3.1 5.7H7.3Z" />
    </svg>
  );
}

const animals = ['orca', 'megalodon', 'octopus'] as const;
const rootChoices = ['random', 'missile', 'plane', 'iceberg', 'tsunami', 'animals', 'pirate'] as const;
type Group = 'animals' | 'plane';
const choices = ['random', ...SHOT_STYLES] as const;
const styleDetails = {
  animals: { Icon: Fish, label: { en: 'Animals', vi: 'Động vật', ko: '동물', zh: '动物' } },
  octopus: { Icon: OctopusIcon, label: { en: 'Giant Octopus', vi: 'Bạch tuộc khổng lồ', ko: '거대 문어', zh: '巨型章鱼' } },
  pirate: { Icon: PirateIcon, label: { en: 'Pirate', vi: 'Hải tặc', ko: '해적', zh: '海盗' } },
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

interface ShotStylePickerProps {
  value: ShotStyleChoice;
  onChange: (next: ShotStyleChoice) => void;
  aircraft: AircraftChoice;
  onAircraftChange: (aircraft: AircraftChoice) => void;
}

export function ShotStylePicker({ value, onChange, aircraft, onAircraftChange }: ShotStylePickerProps) {
  const { pick } = useBattleshipText();
  const id = useId();
  const [group, setGroup] = useState<Group | null>(null);
  const pageRef = useRef<HTMLFieldSetElement>(null);
  const returnTo = useRef<HTMLButtonElement | null>(null);
  const title = pick({ en: 'Shot style', vi: 'Kiểu bắn', ko: '사격 효과', zh: '射击效果' });
  const backLabel = pick({ en: 'Back to shot styles', vi: 'Về kiểu bắn', ko: '사격 효과로 돌아가기', zh: '返回射击效果' });
  const aircraftLabel = pick({ en: 'Aircraft', vi: 'Máy bay', ko: '항공기', zh: '飞机' });
  const auto = pick({ en: 'Auto', vi: 'Tự động', ko: '자동', zh: '自动' });
  const groupLabel = group === 'plane' ? aircraftLabel : pick(styleDetails.animals.label);
  const selectedLabel = value === 'plane'
    ? pick(styleDetails.plane.label) + ' · ' + (aircraft === 'auto' ? auto : aircraftNames[aircraft])
    : pick(styleDetails[value].label);

  useLayoutEffect(() => {
    if (group) {
      const page = pageRef.current;
      const radio = page?.querySelector<HTMLInputElement>('input:checked') ?? page?.querySelector<HTMLInputElement>('input');
      radio?.focus({ preventScroll: true });
    } else if (returnTo.current) {
      returnTo.current.focus({ preventScroll: true });
      returnTo.current = null;
    }
  }, [group]);

  return (
    <section
      className="naval-shot-picker"
      data-testid="bs-shot-style-picker"
      aria-label={title}
      onKeyDown={(event) => {
        if (group && event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setGroup(null);
        }
      }}
    >
      <div className="naval-picker-heading">
        {group ? (
          <div className="naval-picker-crumb">
            <button type="button" data-testid="bs-shot-picker-back" aria-label={backLabel} onClick={() => setGroup(null)}>
              <ChevronLeft aria-hidden="true" />{title}
            </button>
            <span aria-hidden="true">/</span>
            <strong>{groupLabel}</strong>
          </div>
        ) : <strong>{title}</strong>}
        <span className="naval-picker-armed" role="status"><Check aria-hidden="true" />{selectedLabel}</span>
      </div>
      <div className="naval-picker-pages">
        <fieldset className="naval-picker-root" aria-hidden={Boolean(group)} disabled={Boolean(group)}>
          <legend className="sr-only">{title}</legend>
          {rootChoices.map((item) => {
            const { Icon, label } = styleDetails[item];
            if (item === 'animals' || item === 'plane') {
              const active = item === 'plane' ? value === 'plane' : animals.some((animal) => animal === value);
              return (
                <button type="button" key={item} data-style={item} data-testid={`bs-shot-style-${item}`}
                  className="naval-shot-chip naval-shot-folder" data-selected={active} aria-expanded={group === item}
                  onClick={(event) => { returnTo.current = event.currentTarget; setGroup(item); }}>
                  <Icon aria-hidden="true" /><span>{pick(label)}</span><ChevronRight className="naval-picker-arrow" aria-hidden="true" />
                </button>
              );
            }
            return (
              <label key={item} className="naval-shot-option" data-style={item}>
                <input type="radio" name={id} value={item} checked={value === item}
                  onChange={() => onChange(item)} data-testid={`bs-shot-style-${item}`} />
                <span className="naval-shot-chip"><Icon aria-hidden="true" />{pick(label)}</span>
              </label>
            );
          })}
        </fieldset>
        {group && (
          <fieldset key={group} ref={pageRef} className="naval-picker-detail" data-group={group}
            data-testid={group === 'animals' ? 'bs-animal-picker' : 'bs-aircraft-picker'}>
            <legend className="sr-only">{groupLabel}</legend>
            {group === 'animals' ? animals.map((animal) => {
              const { Icon, label } = styleDetails[animal];
              return (
                <label key={animal} className="naval-shot-option" data-style={animal}>
                  <input type="radio" name={id + group} value={animal} checked={value === animal}
                    onChange={() => onChange(animal)} data-testid={`bs-shot-style-${animal}`} />
                  <span className="naval-shot-chip"><Icon /><span>{pick(label)}</span></span>
                </label>
              );
            }) : aircraftChoices.map((model) => (
              <label key={model} className="naval-shot-option" data-style="plane">
                <input type="radio" name={id + group} value={model} checked={value === 'plane' && aircraft === model}
                  onChange={() => { onAircraftChange(model); onChange('plane'); }} data-testid={`bs-aircraft-${model}`} />
                <span className="naval-shot-chip">
                  {model === 'auto' ? <Shuffle aria-hidden="true" /> : (
                    <svg viewBox={aircraftViewBox} aria-hidden="true" focusable="false">
                      {aircraftArt[model].map(({ d, fill }) => <path key={d} d={d} fill={fill} />)}
                    </svg>
                  )}
                  <span>{model === 'auto' ? auto : aircraftNames[model]}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
      </div>
    </section>
  );
}
