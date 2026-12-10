import React from 'react';
import {
  Anchor,
  Compass,
  Container,
  Construction,
  OctagonMinus,
  Repeat2,
  CloudLightning,
  Layers3,
  Route,
} from 'lucide-react';
import type {
  ManifestCard as Card,
  CardColor,
} from '@one-games/manifest-shared';
export const inks = {
  magenta: '#e1007a',
  teal: '#0d9488',
  amber: '#d97706',
  cobalt: '#2563eb',
};
export const emblems = {
  magenta: Container,
  teal: Anchor,
  amber: Construction,
  cobalt: Compass,
};
const specials = {
  skip: OctagonMinus,
  reverse: Repeat2,
  two: Layers3,
  four: CloudLightning,
  wild: Route,
};
export function ManifestCard({ card }: { card?: Card }) {
  const ink = card?.color ? inks[card.color] : '#142b40',
    Emblem = card?.color ? emblems[card.color] : Compass,
    kind = card?.kind,
    Action = typeof kind === 'string' ? specials[kind] : null;
  const mark =
    kind === 'two'
      ? '+2'
      : kind === 'four'
        ? '+4'
        : kind === 'skip'
          ? '⊘'
          : kind === 'reverse'
            ? '⇄'
            : kind === 'wild'
              ? '✦'
              : String(kind);
  return (
    <svg className="mf-card" viewBox="0 0 90 128" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="88"
        height="126"
        rx="12"
        fill={card ? '#fff2d7' : '#122b40'}
        stroke={card && !card.color ? '#e7bf67' : '#c8b68f'}
        strokeWidth="2"
      />
      <rect x="5" y="5" width="80" height="118" rx="9" fill={ink} />
      <g fill="none" stroke="#fff2d7" opacity=".16">
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d={`M5 ${14 + i * 7}q17 -13 40 0t40 0`} />
        ))}
      </g>
      {card ? (
        <>
          <path
            d="M8 79Q21 27 78 27Q70 86 14 102Z"
            fill="#fff2d7"
            opacity=".95"
          />
          <g fill="#fff4df" fontFamily="Arial" fontSize="15" fontWeight="bold">
            {[0, 180].map((a) => (
              <g key={a} transform={`rotate(${a} 45 64)`}>
                <text x="11" y="21">
                  {mark}
                </text>
                <Emblem x="63" y="10" width="15" height="15" />
              </g>
            ))}
          </g>
          {Action ? (
            <Action
              x="27"
              y="42"
              width="37"
              height="43"
              color={ink}
              strokeWidth="2.4"
            />
          ) : (
            <text
              transform="rotate(-8 45 66)"
              x="44"
              y="81"
              textAnchor="middle"
              fontFamily="Georgia"
              fontWeight="bold"
              fontSize="53"
              fill={ink}
            >
              {kind}
            </text>
          )}
          <Emblem
            x="35"
            y="91"
            width="20"
            height="20"
            color="#ffefd2"
            strokeWidth="1.7"
          />
          <path d="M13 112h14m4 0h3" stroke="#fae7c6" opacity=".6" />
        </>
      ) : (
        <>
          <rect
            x="9"
            y="9"
            width="72"
            height="110"
            rx="7"
            fill="none"
            stroke="#d4ab66"
          />
          <path
            d="M45 20L75 64 45 108 15 64Z"
            stroke="#d2b77b"
            fill="#9c1357"
          />
          <Compass x="23" y="42" width="44" height="44" color="#fff0ca" />
          <text
            x="45"
            y="101"
            textAnchor="middle"
            fontSize="8"
            fill="#fff0ca"
            letterSpacing="2"
          >
            ONE
          </text>
        </>
      )}
    </svg>
  );
}
