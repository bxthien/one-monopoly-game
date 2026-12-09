import React, { useEffect, useState } from 'react';
import {
  getLegalActions,
  type PublicPokerState,
  type PokerAction,
} from '@one-games/poker-shared';
import { useWords } from './words.js';
export function ActionBar({
  s,
  i,
  act,
}: {
  s: PublicPokerState;
  i: number;
  act: (a: PokerAction) => void;
}) {
  const { t } = useWords(),
    l = getLegalActions(s, i),
    [amount, setAmount] = useState(l.min),
    [auto, setAuto] = useState(''),
    pot = s.seats.reduce((n, p) => n + p.total, 0);
  const target = Math.min(l.max, Math.max(l.min, amount)),
    match = () => act({ type: l.owed ? 'call' : 'check' });
  useEffect(() => {
    setAmount(l.min);
  }, [l.min, s.actor, s.hand]);
  useEffect(() => {
    if (l.active && auto) {
      setAuto('');
      act({ type: l.owed ? (auto === 'call' ? 'call' : 'fold') : 'check' });
    }
  }, [l.active, auto]);
  useEffect(() => {
    if (!l.active) return;
    const handler = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement).matches('input,select,textarea')
      )
        return;
      switch (e.key.toLowerCase()) {
        case 'f':
          act({ type: 'fold' });
          break;
        case 'c':
          match();
          break;
        case 'r':
          if (l.canRaise) act({ type: 'raise', to: target });
          break;
        case 'a':
          if (l.allin) act({ type: 'allin' });
          break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [s, target]);
  if (!l.active)
    return (
      <div className="pr-wait">
        {t('wait')} · {s.seats[s.actor]?.name}{' '}
        {!s.seats[i].folded &&
          s.seats[i].chips > 0 &&
          (['fold', 'call'] as const).map((k) => (
            <button
              key={k}
              aria-pressed={auto === k}
              onClick={() => setAuto(auto === k ? '' : k)}
            >
              {k === 'fold' ? t('check') + ' / ' + t('fold') : t('auto')}
            </button>
          ))}
      </div>
    );
  return (
    <div className="pr-actions">
      <div>
        <button onClick={() => act({ type: 'fold' })}>
          {t('fold')} <kbd>F</kbd>
        </button>
        <button onClick={match}>
          {t(l.owed ? 'call' : 'check')} {l.call || ''} <kbd>C</kbd>
        </button>
        <button
          className="pr-gold"
          disabled={!l.canRaise}
          onClick={() => act({ type: 'raise', to: target })}
        >
          {t('raise')} {target} <kbd>R</kbd>
        </button>
        <button disabled={!l.allin} onClick={() => act({ type: 'allin' })}>
          {t('allin')} <kbd>A</kbd>
        </button>
      </div>
      {l.canRaise && (
        <div className="pr-bets">
          <input
            aria-label={t('raise')}
            type="range"
            min={Math.min(l.min, l.max)}
            max={l.max}
            value={target}
            onChange={(e) => setAmount(+e.target.value)}
          />
          {[0, 0.5, 0.75, 1].map((f, n) => (
            <button
              key={f}
              onClick={() =>
                setAmount(f ? s.price + Math.round((pot + l.call) * f) : l.min)
              }
            >
              {[t('min'), '½', '¾', t('betPot')][n]}
            </button>
          ))}
          <input
            aria-label={t('raise')}
            type="number"
            value={amount}
            min={Math.min(l.min, l.max)}
            max={l.max}
            onChange={(e) => setAmount(+e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
