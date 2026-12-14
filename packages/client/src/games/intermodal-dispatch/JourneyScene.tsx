import type { CSSProperties } from 'react';
import { Check, MapPin } from 'lucide-react';
import { stages, type Stage } from './guided.js';
import type { T, TextKey } from './copy.js';

function Warehouse({ x, color }: { x: number; color: string }) {
  return (
    <g transform={'translate(' + x + ' 143)'}>
      <ellipse cy="7" rx="57" ry="8" fill="#b8c4aa" />
      <path d="M-46 -31 -8 -50 39 -36 2 -17Z" fill="#739991" />
      <path d="M-46 -31 2 -17V8L-46 -6Z" fill="#e9cfa6" />
      <path d="M2 -17 39 -36V-9L2 8Z" fill="#c7b58c" />
      <path d="m-38 -18 17 5v15l-17-5Z" fill={color} />
      <path d="m-14 -11 11 3v7l-11-3Z" fill="#658c89" />
      <path d="m10 -16 7-3v7l-7 3Zm12 -6 7-3v7l-7 3Z" fill="#648681" />
      <path
        d="m-40 -32 33-15m-20 19 33-15m-18 19 33-15"
        stroke="#a5bcb0"
        fill="none"
        strokeWidth="2"
      />
    </g>
  );
}
function Containers({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <rect width="40" height="14" fill={color} rx="1.5" />
      <path d="m0 0 7-4h40l-7 4Z" fill="#ecdec0" />
      <path d="m40 0 7-4v14l-7 4Z" fill="#6a776a" />
      <path
        d="M5 2v10m6-10v10m6-10v10m6-10v10m6-10v10m6-10v10"
        stroke="#334e43"
        strokeOpacity=".28"
        strokeWidth="2"
      />
    </g>
  );
}
function Truck({ empty }: { empty: boolean }) {
  return (
    <g>
      <path d="M-23 -2h44v5h-44Z" fill="#203d37" />
      <path d="M7 -14h10l7 9v5H7Z" fill="#d88741" />
      <path d="M10 -12h6l4 6H10Z" fill="#d8eeeb" />
      <rect
        x="-23"
        y="-16"
        width="28"
        height="14"
        rx="1"
        fill={empty ? '#879b80' : '#c5623a'}
      />
      <path
        d="M-18 -14v10m6-10v10m6-10v10m6-10v10"
        stroke={empty ? '#687f68' : '#914726'}
      />
      <g fill="#2b423a" stroke="#e4dfc2" strokeWidth="2">
        <circle cx="-14" cy="3" r="5" />
        <circle cx="15" cy="3" r="5" />
      </g>
    </g>
  );
}
export default function JourneyScene({
  stage,
  sea,
  stops,
  t,
}: {
  stage: Stage;
  sea: boolean;
  stops: string[];
  t: T;
}) {
  const i = stages.indexOf(stage),
    point = 100 + i * 200;
  const kinds: TextKey[] = [
    'firstPoint',
    'loadPoint',
    'endPoint',
    'depotPoint',
  ];
  return (
    <div className="jd-scene" role="group" aria-label={t('guideMap')}>
      <svg viewBox="0 0 800 211" aria-hidden="true" className="jd-art">
        <rect width="800" height="211" fill="#deeee7" />
        <circle cx="682" cy="37" r="17" fill="#f9d88c" />
        <g fill="#fafbf0">
          <path d="M20 32q4-8 15-7 6-18 22-9 5 2 7 9 16-1 19 7Z" />
          <path d="M411 28q4-7 11-6 8-14 18-7 5 2 6 7 10-1 15 6Z" />
        </g>
        <path
          d="M0 73 32 66 79 70 135 49 164 53 215 34 234 36 280 60 323 55 351 68 380 61 415 74 461 69 497 54 520 59 564 41 600 56 645 49 681 70 721 64 754 70 800 53v51H0Z"
          fill="#afcabe"
        />
        <path
          d="M0 81 48 76 93 80 160 66 205 74 245 65 295 79 351 69 414 80 476 73 540 80 600 62 652 65 688 77 739 70 800 77v12H0Z"
          fill="#92b4a3"
        />
        <path d="M0 82h800v84H0Z" fill="#a8cfc8" />
        <g stroke="#d7eae0" strokeWidth="2" strokeLinecap="round">
          <path d="M18 93h74m25 0h18m239 10h75m16 0h15m201-10h80m-575 13h51m82-19h42m-101 31h64m357-6h51" />
        </g>
        <g transform="translate(565 89)">
          <path d="M-29 0h59l-10 7h-38Z" fill="#507578" />
          <path d="M-21 -5h18v5h-18Z" fill="#c77553" />
          <path d="M0 -7h11v7H0Z" fill="#ba9b61" />
          <path d="M13 -11h6v11h-6Z" fill="#f7efd6" />
        </g>
        <path
          d="M0 115 119 109 193 115 312 108 416 118 527 111 621 118 716 111 800 113v98H0Z"
          fill="#e4dfbe"
        />
        <path
          d="m0 121 119-6 74 6 119-7 104 10 111-7 94 7 95-7 84 2"
          fill="none"
          stroke="#c9bc98"
          strokeWidth="2"
        />
        <g fill="#91ac85">
          <path d="M23 144v-25l-8 18h6l-6 7Zm159-11v-32l-10 23h6l-6 9Zm406-3v-24l-8 17h5l-5 7Zm189 12v-35l-10 25h6l-7 10Z" />
        </g>
        <Warehouse x={100} color="#697d72" />
        <Warehouse x={500} color="#aa7248" />
        <g transform="translate(300 148)">
          <ellipse cy="2" rx="62" ry="6" fill="#b8c4aa" />
          <Containers x={-39} y={-14} color="#c3754b" />
          <Containers x={7} y={-15} color="#79978b" />
          <path
            d="M-42 0v-66h12v66m52 0v-61m-62 4 47-33 66 33h-93m25-5 12-28 3 27"
            fill="none"
            stroke="#3c7268"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path
            d="M34-56v21m-5 3h10"
            stroke="#49695d"
            fill="none"
            strokeWidth="2"
          />
        </g>
        <g transform="translate(700 144)">
          <ellipse cy="7" rx="56" ry="7" fill="#b8c4aa" />
          <Containers x={-43} y={-11} color="#bd8059" />
          <Containers x={1} y={-11} color="#779d90" />
          <Containers x={-24} y={-29} color="#d4aa63" />
        </g>
        <path d="M0 185h800" stroke="#c4c5a7" strokeWidth="16" />
        <path
          d="M0 185h800"
          stroke="#f9f5df"
          strokeWidth="2"
          strokeDasharray="12 9"
        />
        {sea ? (
          <g>
            <path d="M300 185H500" stroke="#8dbbb3" strokeWidth="20" />
            <path
              d="M310 190h22m20-10h32m26 10h40m15-11h24"
              stroke="#dcece1"
              strokeWidth="2"
            />
          </g>
        ) : (
          <g>
            <path
              d="M300 185H500"
              stroke="#8d9580"
              strokeWidth="15"
              strokeDasharray="4 5"
            />
            <path
              d="M300 181H500m-200 8H500"
              stroke="#69776a"
              strokeWidth="2"
            />
          </g>
        )}
        <path
          d={'M100 185H' + point}
          stroke="#598875"
          strokeWidth="5"
          fill="none"
        />
        {[100, 300, 500, 700].map((x, j) => (
          <circle
            key={x}
            cx={x}
            cy="185"
            r={i === j ? 7 : 4}
            fill={j <= i ? '#356756' : '#a4aa8e'}
            stroke="#f8f6df"
            strokeWidth="2"
          />
        ))}
        <g
          className="jd-marker"
          style={{ '--marker-x': point + 'px' } as CSSProperties}
        >
          <ellipse cy="2" rx="29" ry="5" fill="#596650" opacity=".25" />
          {i === 2 ? (
            sea ? (
              <g>
                <path d="M-26-5h53L16 4h-32Z" fill="#27585b" />
                <path d="M-18-14H0v9h-18Z" fill="#c77947" />
                <path d="M3-18h11v13H3Z" fill="#faf7dc" />
              </g>
            ) : (
              <g>
                <path d="M-27-15h37l15 9v7h-52Z" fill="#be713e" />
                <path d="M4-13h6l9 6H4Z" fill="#d9eeea" />
                <path d="M-24-10h21" stroke="#f0c07f" strokeWidth="3" />
                <circle cx="-17" cy="2" r="4" fill="#30453d" />
                <circle cx="15" cy="2" r="4" fill="#30453d" />
              </g>
            )
          ) : (
            <Truck empty={i === 3} />
          )}
        </g>
      </svg>
      <ol className="jd-stops">
        {stops.map((stop, j) => (
          <li
            key={j}
            aria-current={j === i ? 'step' : undefined}
            data-done={j < i}
          >
            <small>
              {j < i ? (
                <Check size={11} />
              ) : j === i ? (
                <MapPin size={11} />
              ) : null}
              {t(kinds[j])}
            </small>
            <b>{stop}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
