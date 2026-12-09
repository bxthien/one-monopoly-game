import React from 'react';
import type { Card, CardBackStyle } from '@one-games/poker-shared';
import { pip, crown, pipLocations } from './cardArt.js';
export function CustomCard({
  card,
  back = 'emerald',
  pro = false,
  win = false,
  dim = false,
  delay = 0,
}: {
  card?: Card;
  back?: CardBackStyle;
  pro?: boolean;
  win?: boolean;
  dim?: boolean;
  delay?: number;
}) {
  const gold = '#ba9456',
    rank = card
      ? [
          '',
          '',
          '2',
          '3',
          '4',
          '5',
          '6',
          '7',
          '8',
          '9',
          '10',
          'J',
          'Q',
          'K',
          'A',
        ][card.rank]
      : '';
  const ink = card
    ? {
        s: '#192027',
        h: '#a72b46',
        d: pro ? '#2455ae' : '#a72b46',
        c: pro ? '#176e4c' : '#192027',
      }[card.suit]
    : gold;
  const symbol = card ? pip[card.suit] : pip.s;
  return (
    <span
      className={'pr-card ' + (win ? 'win ' : '') + (dim ? 'dim' : '')}
      style={{ animationDelay: delay + 'ms' }}
    >
      <svg
        key={card ? rank + card.suit : 'back'}
        viewBox="0 0 82 116"
        role="img"
        aria-label={card ? rank + card.suit : '◆'}
      >
        <rect
          x="1"
          y="1"
          width="80"
          height="114"
          rx="7"
          fill={
            card
              ? '#fcf7e9'
              : { emerald: '#13463c', obsidian: '#20232c', crimson: '#671a35' }[
                  back
                ]
          }
        />
        <rect
          x="4.5"
          y="4.5"
          width="73"
          height="107"
          rx="4"
          fill="none"
          stroke={gold}
          strokeWidth=".8"
        />
        {card ? (
          <>
            <g fill={ink}>
              {[0, 180].map((a) => (
                <g key={a} transform={'rotate(' + a + ' 41 58)'}>
                  <text
                    x="12"
                    y="20"
                    textAnchor="middle"
                    fontSize="16"
                    fontFamily="Georgia"
                    fontWeight="bold"
                  >
                    {rank}
                  </text>
                  <path d={symbol} transform="translate(12 28) scale(.34)" />
                </g>
              ))}
            </g>
            <g transform="translate(41 58)" fill={ink}>
              {card.rank < 11 ? (
                pipLocations[card.rank].map(([x, y], i) => (
                  <path
                    key={i}
                    d={symbol}
                    transform={
                      'translate(' +
                      x +
                      ' ' +
                      y +
                      ') scale(.65) rotate(' +
                      (y > 0 ? 180 : 0) +
                      ')'
                    }
                  />
                ))
              ) : card.rank === 14 ? (
                <>
                  <path d="M0 -33L22 0 0 33 -22 0Z" fill="none" stroke={gold} />
                  <path d={symbol} transform="scale(1.65)" />
                  <path
                    d={crown}
                    fill={gold}
                    transform="translate(0 -25) scale(.42)"
                  />
                </>
              ) : (
                <>
                  <path
                    d="M0 -38L23 -20V20L0 38 -23 20V-20Z"
                    fill="none"
                    stroke={gold}
                  />
                  {[0, 180].map((a) => (
                    <g key={a} transform={'rotate(' + a + ')'}>
                      <path
                        d={
                          card.rank === 12
                            ? 'M-18 0Q-14 -10 -11 -13Q-17 -23 -6 -29L6 -29 10 -21 13 -17 9 -15Q13 -9 4 -8L18 -2 19 0Z'
                            : 'M-18 0L-11 -9 -4 -12 -9 -20 -6 -28 7 -28 10 -21 13 -17 9 -15 8 -10 18 -5 19 0Z'
                        }
                      />
                      {card.rank === 13 && (
                        <path
                          d="M-1 -17L4 -14 10 -16 8 -11 3 -8 -1 -12Z"
                          fill={gold}
                        />
                      )}
                      {card.rank === 12 && (
                        <circle cx="-4" cy="-17" r="2" fill={gold} />
                      )}
                      <path
                        d={
                          card.rank === 11
                            ? 'M-10 -25Q-8 -35 13 -29L6 -22Z'
                            : crown
                        }
                        fill={gold}
                        transform={
                          card.rank === 11 ? '' : 'translate(0 -25) scale(.67)'
                        }
                      />
                      <path
                        d="M-14 -2L-6 -9 3 -3 9 -8 15 -3M0 -21L5 -21"
                        stroke={gold}
                        fill="none"
                      />
                    </g>
                  ))}
                </>
              )}
            </g>
          </>
        ) : (
          <g stroke={gold} fill="none">
            <rect x="8" y="8" width="66" height="100" rx="2" />
            {Array.from({ length: 12 }, (_, i) => (
              <g key={i}>
                <path
                  d={
                    'M9 ' +
                    (10 + i * 8) +
                    ' Q41 58 73 ' +
                    (106 - i * 8) +
                    ' M73 ' +
                    (10 + i * 8) +
                    ' Q41 58 9 ' +
                    (106 - i * 8)
                  }
                  opacity=".45"
                  strokeWidth=".7"
                />
              </g>
            ))}
            <path d="M41 17L66 58 41 99 16 58Z" fill="#202823" />
            <path d="M41 24L60 58 41 92 22 58Z" />
            <path
              d={crown}
              transform="translate(41 56) scale(.83)"
              fill={gold}
            />
            <path d="M32 65H50 M37 69H45" />
          </g>
        )}
      </svg>
    </span>
  );
}
