import { useId } from 'react';
import { Gauge, Waves, Wind } from 'lucide-react';
import { VESSELS, type CargoSnapshot, type CargoType } from './spec.js';
import type { Translate } from './words.js';

const paint: Record<CargoType, [string, string, string]> = {
  dry: ['#d25d8e', '#a12e64', '#82204c'],
  'high-cube': ['#5ba7aa', '#287b80', '#1c6068'],
  reefer: ['#f4f2df', '#d6d8c7', '#aeb9ad'],
  tank: ['#ddd9c8', '#578594', '#365e6e'],
  flatrack: ['#bd8d42', '#8e692d', '#795b2e'],
};
export function CargoThumb({ type }: { type: CargoType }) {
  const [roof, side, end] = paint[type];
  const coilGradient = useId();
  const length = type === 'high-cube' || type === 'flatrack' ? 61 : 48;
  const ex = 29 + length,
    ey = 35 - length * 0.28;
  const corners = [
    [9, 25],
    [29, 35],
    [ex, ey],
    [ex - 20, ey - 10],
  ];
  return (
    <svg viewBox="0 0 100 63" aria-hidden="true" className="cb-cargo-thumb">
      <defs>
        <linearGradient id={coilGradient}>
          <stop stopColor="#697d7c" />
          <stop offset=".4" stopColor="#e5e6d5" />
          <stop offset=".65" stopColor="#a8b6af" />
          <stop offset=".85" stopColor="#657679" />
          <stop offset="1" stopColor="#a4ada2" />
        </linearGradient>
      </defs>
      <ellipse
        cx="49"
        cy="47"
        rx="37"
        ry="7"
        fill="#294c43"
        opacity=".09"
        transform="rotate(-13 49 47)"
      />
      {type === 'tank' ? (
        <>
          <path
            d={
              'M16 31 L' +
              (ex - 14) +
              ' ' +
              (ey - 4) +
              ' Q' +
              (ex + 3) +
              ' ' +
              (ey + 2) +
              ' ' +
              (ex - 3) +
              ' ' +
              (ey + 14) +
              ' L33 49 Q15 45 16 31Z'
            }
            fill={'url(#' + coilGradient + ')'}
            stroke="#748888"
            strokeWidth=".7"
          />
          <ellipse
            cx="25.5"
            cy="39"
            rx="9"
            ry="10"
            transform="rotate(-28 25.5 39)"
            fill="#d3d8ce"
            stroke="#899894"
          />
          <ellipse
            cx="25.5"
            cy="39"
            rx="6.4"
            ry="7"
            transform="rotate(-28 25.5 39)"
            fill="none"
            stroke="#b0bdb4"
          />
          <path
            d={`M9 25L29 35L${ex} ${ey}L${ex - 20} ${ey - 10}Z M9 25v17l20 11V35m0 18l${length} ${-length * 0.28}V${ey} M9 42L${ex - 20} ${ey + 8} V${ey - 10}`}
            fill="none"
            stroke="#b86e3f"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M41 28l11-3 5 2-11 3z" fill="#646e68" />
          <path d="M54 37l3-2 2 3-3 2z" fill="#f5b644" />
        </>
      ) : type === 'flatrack' ? (
        <>
          <path d={`M9 39l20 10L${ex} ${ey + 14}l-20-10z`} fill={roof} />
          <path d={`M9 39l20 10L${ex} ${ey + 14}v4L29 54 9 44Z`} fill={side} />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(${25 + i * 16} ${34 - i * 4.4})`}>
              <path d="M-6 -5l9-3q8 0 9 7q1 4-2 7l-10 3z" fill={'url(#' + coilGradient + ')'} />
              <ellipse
                cx="0"
                cy="2"
                rx="6.8"
                ry="8"
                transform="rotate(-18)"
                fill="#778b88"
                stroke="#c8d0c1"
                strokeWidth="1.3"
              />
              <ellipse cx="0" cy="2" rx="2.7" ry="3.3" fill="#3d5052" />
              <path d="M-8 10l5-2 4 2 5-3" fill="none" stroke="#ae763d" strokeWidth="2" />
            </g>
          ))}
          <path
            d={`M9 40V26l3 1v12l14 7V33l3 2v14z M${ex - 20} ${ey + 4}v-14l2 1v12l16 8V${ey - 1}l2 1v14Z`}
            fill={end}
          />
        </>
      ) : (
        <>
          <path d={`M9 25L${ex - 20} ${ey - 10}L${ex} ${ey}L29 35Z`} fill={roof} />
          <path d={`M29 35L${ex} ${ey}v18L29 53Z`} fill={side} />
          <path d="M9 25l20 10v18L9 42Z" fill={end} />
          {Array.from({ length: Math.floor(length / 3.1) }, (_, i) => {
            const x = 32 + i * 3.1,
              y = 35 - (x - 29) * 0.28;
            return (
              <path
                key={i}
                d={`M${x} ${y + 1}v15`}
                stroke="#183839"
                strokeOpacity=".23"
                strokeWidth="1.1"
              />
            );
          })}
          <path d="M19 31v16m-6-18v13m12-8v15" stroke="#e8debd" opacity=".82" strokeWidth=".9" />
          {type === 'reefer' ? (
            <>
              <path d={`M30 45L${ex} ${ey + 10}v2L30 47Z`} fill="#487e9e" />
              <ellipse cx="14.4" cy="35" rx="2.6" ry="3.7" fill="#3f6266" />
              <ellipse cx="22" cy="38.7" rx="2.5" ry="3.8" fill="#3f6266" />
              <circle cx="17" cy="31" r="1" fill="#66e591" />
            </>
          ) : (
            <text
              x="38"
              y="54"
              fontSize="8"
              fontWeight="900"
              fill="#f6eedf"
              opacity=".92"
              transform="matrix(1 -.28 0 1 0 0)"
            >
              ONE
            </text>
          )}
        </>
      )}
      {corners.map(([x, y], i) => (
        <rect key={i} x={x - 0.7} y={y - 0.8} width="2" height="1.6" rx=".2" fill="#394a48" />
      ))}
    </svg>
  );
}
function signed(value: number) {
  const safe = Math.abs(value) < 0.05 ? 0 : value;
  return (safe > 0 ? '+' : '') + safe.toFixed(1) + '°';
}
const pt = (radius: number, angle: number) => {
  const r = (angle * Math.PI) / 180;
  return [81 + radius * Math.sin(r), 64 - radius * Math.cos(r)];
};
function arc(from: number, to: number) {
  const [x1, y1] = pt(52, from),
    [x2, y2] = pt(52, to);
  return `M${x1} ${y1} A52 52 0 0 1 ${x2} ${y2}`;
}
export function Clinometer({ s, t }: { s: CargoSnapshot; t: Translate }) {
  const limit = VESSELS[s.vessel].maxRoll,
    pointer = Math.max(-80, Math.min(80, (s.roll / limit) * 61)),
    tilt = Math.max(-42, Math.min(42, s.roll));
  return (
    <section
      className="cb-panel cb-gauge-card"
      data-testid="cb-clinometer"
      data-roll={s.roll}
      data-pitch={s.pitch}
      data-capsize-hold={s.capsizeHold}
    >
      <h3>
        <Gauge size={15} />
        {t('clinometer')}
      </h3>
      <div className="cb-gauge-face">
        <svg viewBox="0 0 162 78" aria-hidden="true">
          <path
            d={arc(-81, -61) + ' ' + arc(61, 81)}
            stroke="#de807d"
            fill="none"
            strokeWidth="4"
          />
          <path
            d={arc(-58, -34) + ' ' + arc(34, 58)}
            stroke="#dfbb77"
            fill="none"
            strokeWidth="3"
          />
          <path d={arc(-31, 31)} stroke="#8cccc3" fill="none" strokeWidth="3" />
          {Array.from({ length: 17 }, (_, i) => {
            const a = -80 + i * 10,
              b = pt(48, a),
              e = pt(i % 2 ? 45 : 43, a);
            return (
              <line
                key={i}
                x1={b[0]}
                y1={b[1]}
                x2={e[0]}
                y2={e[1]}
                stroke="#a6bfb1"
                strokeWidth=".85"
              />
            );
          })}
          <path d="M16 57h130" stroke="#91c6b7" strokeDasharray="3 3" opacity=".7" />
          <g transform={`rotate(${tilt} 81 55)`}>
            <path d="M58 47h46l-8 13-14 5-15-5z" fill="#d9eadd" />
            <path d="M64 53h34l-3 5-13 5-14-4z" fill="#81aba1" />
            <path d="M66 41h13v5H66zm15-3h13v8H81z" fill="#edb771" />
            <path d="M57 46h48" stroke="#fffce9" strokeWidth="2" />
          </g>
          <path d="M77.5 18l3.5-8 3.5 8z" fill="#fff6cf" transform={`rotate(${pointer} 81 64)`} />
          <text x="10" y="73" fill="#adcbbf" fontSize="7">
            −{limit}°
          </text>
          <text x="131" y="73" fill="#adcbbf" fontSize="7">
            +{limit}°
          </text>
        </svg>
        <dl>
          <div>
            <dt>{t('roll')}</dt>
            <dd>{signed(s.roll)}</dd>
          </div>
          <div>
            <dt>{t('pitch')}</dt>
            <dd>{signed(s.pitch)}</dd>
          </div>
        </dl>
      </div>
      <div className="cb-hold">
        <span>{t('hold')}</span>
        <progress max="1" value={s.capsizeHold} aria-label={t('hold')} />
        <b>{Math.round(s.capsizeHold * 100)}%</b>
      </div>
    </section>
  );
}
export function SeaState({ snapshot: s, t }: { snapshot: CargoSnapshot; t: Translate }) {
  return (
    <div className="cb-sea-state" aria-label={t('weather')}>
      <Waves size={14} />
      <b>{t(s.weather.id)}</b>
      <i />
      <span aria-label={t('wind')}>
        <Wind size={13} />
        {Math.round(s.weather.windKnots)} kn
      </span>
      {(s.weather.gustWarning || s.weather.gust) && (
        <strong role="status">{t(s.weather.gust ? 'gust' : 'gustWarn')}</strong>
      )}
    </div>
  );
}
