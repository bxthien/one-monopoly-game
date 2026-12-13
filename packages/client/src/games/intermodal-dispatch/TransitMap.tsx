import { useState } from 'react';
import {
  Anchor,
  Box,
  Building2,
  Globe2,
  LockKeyhole,
  MapPinned,
  TrainFront,
  Truck,
  Ship,
  X,
  Flag,
  Navigation2,
  Waves,
  Network,
} from 'lucide-react';
import {
  edges,
  nodes,
  places,
  regions,
  rates,
  type Region,
  type MapNode,
  type Mode,
} from './network.js';
import {
  level,
  inventory,
  specs,
  pathOf,
  contractOf,
  type BookingOrder,
  type Desk,
} from './engine.js';
import type { T } from './copy.js';
const coasts: Record<Region, string> = {
  VN: 'M-65 -55H635V54L569 69 548 84 522 87 501 116 461 124 439 143 403 151 385 174 386 199 397 222 428 245 444 266 497 284 500 302 479 322 473 352 483 377 464 399 458 435 422 449 409 475 382 476 361 499 326 511 306 532 268 523 237 546 207 540 187 562 129 575 106 556 67 575H-65Z',
  CN: 'M-60 -60H540L535 35 511 63 524 83 498 110 505 133 465 161 456 177 480 189 497 213 469 240 493 271 478 304 493 325 480 342 502 368 500 412 474 431 456 458 423 462 401 493 373 501 354 542 328 575H-60Z',
  EU: 'M-60 220L39 215 63 231 110 208 140 222 156 193 199 180 222 153 253 163 276 135 305 138 324 105 349 114 373 89 389 104 411 97 437 112 452 88 469 54 488 39 534 35 564 -65H660V620H-60Z',
  US: 'M-65 -50H613L575 63 558 101 530 125 511 131 487 163 503 182 481 202 466 216 456 249 422 261 408 299 389 314 376 362 348 376 361 410 346 427 328 399 306 396 285 422 254 412 233 438 214 460 191 445 172 421 150 407 130 381 105 366 104 338 87 306 74 293 65 251 49 234 52 202 29 165 22 134 0 118Z',
};
const colors = {
  Truck: '#66766a',
  Rail: '#265755',
  Vessel: '#368ba0',
  Barge: '#477cba',
};
const symbols = {
  Warehouse: Building2,
  Depot: Box,
  Seaport: Anchor,
  RailStation: TrainFront,
  BorderGate: Flag,
};
const transport = { Truck, Rail: TrainFront, Vessel: Ship, Barge: Waves };
type Point = { x: number; y: number };
const position = (n: MapNode, global: boolean): Point => {
  if (!global) return n;
  const anchor = { VN: [18, 294], CN: [72, 90], EU: [317, 15], US: [340, 290] }[
    n.region
  ];
  return { x: anchor[0] + n.x * 0.42, y: anchor[1] + n.y * 0.4 };
};
function draw(a: Point, b: Point, mode: Mode) {
  const bend = mode === 'Vessel' ? 0.18 : mode === 'Barge' ? -0.1 : 0;
  const center = {
    x: (a.x + b.x) / 2 + (b.y - a.y) * bend,
    y: (a.y + b.y) / 2 - (b.x - a.x) * bend,
  };
  return {
    d:
      'M ' +
      a.x +
      ' ' +
      a.y +
      ' Q ' +
      center.x +
      ' ' +
      center.y +
      ' ' +
      b.x +
      ' ' +
      b.y,
    at: (t: number) => ({
      x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * center.x + t * t * b.x,
      y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * center.y + t * t * b.y,
    }),
  };
}
function line(a: string, b: string, mode: Mode, world: boolean) {
  const reverse = a > b;
  const curve = draw(
    position(places[reverse ? b : a], world),
    position(places[reverse ? a : b], world),
    mode,
  );
  return { d: curve.d, at: (t: number) => curve.at(reverse ? 1 - t : t) };
}
function Landscape({ region }: { region: Region }) {
  const coast = coasts[region];
  return (
    <>
      <defs>
        <pattern
          id="im-grid"
          width="36"
          height="36"
          patternUnits="userSpaceOnUse"
        >
          <path d="M36 0H0V36" fill="none" stroke="#80aaa4" strokeWidth=".65" />
          <circle r="1.1" fill="#93af9f" />
        </pattern>
        <pattern
          id="im-farms"
          width="96"
          height="88"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-23)"
        >
          <g fill="#d9decb" opacity=".8">
            <rect x="9" y="16" width="19" height="6" rx="2" />
            <rect x="9" y="25" width="19" height="6" rx="2" />
            <rect x="31" y="16" width="10" height="15" rx="2" />
          </g>
        </pattern>
      </defs>
      <rect width="600" height="550" fill="#c2e1de" />
      {[56, 36, 17].map((w, i) => (
        <path
          key={w}
          d={coast}
          fill="none"
          stroke={['#b8dcd9', '#add4cf', '#a0c9be'][i]}
          strokeWidth={w}
          strokeLinejoin="round"
        />
      ))}
      <path d={coast} fill="#eceedf" />
      <path d={coast} fill="url(#im-farms)" />
      {region === 'VN' && (
        <g fill="#e1e6d4">
          <path d="M0 149 78 127 110 166 153 183 184 226 232 250 255 296 198 281 157 246 111 229 71 186 0 173Z" />
          <path d="M0 194 78 219 112 250 150 273 189 308 208 346 167 332 124 296 74 279 43 244 0 238Z" />
          <path d="M66 551 135 492 162 498 217 467 264 466 252 485 204 508 165 516 123 550Z" />
        </g>
      )}
      <rect width="600" height="550" fill="url(#im-grid)" opacity=".55" />
    </>
  );
}
export default function TransitMap({
  onDetails,
  s,
  b,
  t,
}: {
  onDetails: () => void;
  s: Desk;
  b: BookingOrder;
  t: T;
}) {
  const [view, setView] = useState<Region | 'world'>(
      contractOf(b).region === 'VN' ? 'VN' : 'world',
    ),
    [focus, setFocus] = useState<string | null>(null);
  const world = view === 'world',
    unlocked = level(s),
    shown = (n: MapNode) =>
      world ? regions.indexOf(n.region) <= unlocked : n.region === view;
  const selected = pathOf(b),
    pairs = new Set(
      selected.slice(1).map((x, i) => [selected[i], x].sort().join('/')),
    );
  const links = edges.filter(
    (e) =>
      e.origin < e.target && shown(places[e.origin]) && shown(places[e.target]),
  );
  const n = focus ? places[focus] : null;
  const local = world ? 'VN' : view;
  const pick = (v: typeof view) => {
    setView(v);
    setFocus(null);
  };
  return (
    <section className="im-map" aria-label={t('map')}>
      <header className="im-maphead">
        <div>
          <small>
            <MapPinned size={13} /> {t('map')}
          </small>
          <h2>{world ? t('overview') : t(view)}</h2>
        </div>
        <div className="im-scale">
          <span>
            {t('nodes')} · {nodes.filter(shown).length}
          </span>
          <i />
        </div>
      </header>
      <nav className="im-regiontabs" aria-label={t('regions')}>
        <button
          aria-pressed={world}
          onClick={() => pick('world')}
          title={t('overview')}
        >
          <Globe2 size={14} />
        </button>
        {regions.map((r, i) => (
          <button
            key={r}
            disabled={i > unlocked}
            title={
              i > unlocked ? t('locked') + ' · ' + rates.unlockAt[i] : t(r)
            }
            aria-pressed={view === r}
            onClick={() => pick(r)}
          >
            {i > unlocked && <LockKeyhole size={10} />} {t(r)}
          </button>
        ))}
      </nav>
      <div className="im-chart">
        <svg
          className="im-chart-svg"
          viewBox="0 0 600 550"
          aria-label={t('corridor')}
        >
          <defs>
            <clipPath id="im-frame">
              <rect width="600" height="550" />
            </clipPath>
          </defs>
          <g clipPath="url(#im-frame)">
            {!world ? (
              <Landscape region={local} />
            ) : (
              <>
                <rect width="600" height="550" fill="#d9e8df" />
                {regions.map((r) => {
                  const a = position(
                    { region: r, x: 0, y: 0 } as MapNode,
                    true,
                  );
                  return (
                    <g
                      key={r}
                      opacity={regions.indexOf(r) <= unlocked ? 1 : 0.38}
                    >
                      <rect
                        x={a.x}
                        y={a.y}
                        width="237"
                        height="221"
                        rx="22"
                        fill="#edf0e3"
                        stroke="#acbdac"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={a.x + 10}
                        y={a.y + 17}
                        className="im-regionlabel"
                      >
                        {t(r)}
                      </text>
                    </g>
                  );
                })}
              </>
            )}
            {!world && (
              <>
                <g transform="translate(550 52)">
                  <path d="M0 -12 6 8 0 4 -6 8Z" fill="#365b58" />
                  <text y="-18" textAnchor="middle" className="im-regionlabel">
                    N
                  </text>
                </g>
                {view === 'VN' && (
                  <text
                    x="504"
                    y="211"
                    textAnchor="middle"
                    className="im-waterlabel"
                  >
                    {t('sea')}
                  </text>
                )}
              </>
            )}
            {links.map((e) => {
              const d = line(e.origin, e.target, e.mode, world).d,
                chosen = pairs.has([e.origin, e.target].sort().join('/'));
              return (
                <g key={e.origin + e.target}>
                  <path
                    d={d}
                    fill="none"
                    stroke={chosen ? '#fff7d7' : '#edf1df'}
                    strokeWidth={chosen ? 8 : 5}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={chosen ? '#c55a26' : colors[e.mode]}
                    strokeWidth={chosen ? 4 : 2}
                    strokeDasharray={
                      e.mode === 'Vessel'
                        ? '7 5'
                        : e.mode === 'Barge'
                          ? '3 4'
                          : undefined
                    }
                  />
                  {e.mode === 'Rail' && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#f1f0dc"
                      strokeWidth="1.25"
                      strokeDasharray="2 5"
                    />
                  )}
                </g>
              );
            })}
            {nodes.filter(shown).map((node) => {
              const a = position(node, world),
                active = selected.includes(node.id),
                Icon = symbols[node.kind];
              const size = world ? 10 : 13;
              return (
                <g
                  key={node.id}
                  className="im-node"
                  role="button"
                  tabIndex={0}
                  aria-label={node.name + ' · ' + t(node.kind)}
                  onClick={() => setFocus(node.id)}
                  onKeyDown={(e) => {
                    if (['Enter', ' '].includes(e.key)) {
                      e.preventDefault();
                      setFocus(node.id);
                    }
                  }}
                  transform={'translate(' + a.x + ' ' + a.y + ')'}
                >
                  <title>{node.name}</title>
                  <circle r={size + 5} fill="transparent" />
                  {active && (
                    <circle r={size + 3} fill="#e4ae73" opacity=".65" />
                  )}
                  <rect
                    x={-size}
                    y={-size}
                    width={size * 2}
                    height={size * 2}
                    rx={
                      node.kind === 'Warehouse'
                        ? 3
                        : node.kind === 'Depot'
                          ? size
                          : 5
                    }
                    fill={active ? '#193f3d' : '#f9faf0'}
                    stroke={active ? '#153d3b' : '#57756e'}
                    strokeWidth={1.8}
                  />
                  <Icon
                    x={-size * 0.62}
                    y={-size * 0.62}
                    width={size * 1.24}
                    height={size * 1.24}
                    color={active ? '#fff6dc' : '#3b625d'}
                    aria-hidden="true"
                  />
                  {(!world || active) && (
                    <text
                      y={size + 14}
                      textAnchor="middle"
                      className="im-nodelabel"
                    >
                      {world ? node.short : node.name}
                    </text>
                  )}
                </g>
              );
            })}
            {Object.values(s.vehicles)
              .filter((v) => shown(places[v.from]) && shown(places[v.to]))
              .map((v) => {
                const a = line(v.from, v.to, v.mode, world).at(
                    Math.min(
                      1,
                      Math.max(0, (s.now - v.start) / (v.end - v.start)),
                    ),
                  ),
                  I = transport[v.mode];
                return (
                  <g
                    key={v.id}
                    transform={'translate(' + a.x + ' ' + a.y + ')'}
                    pointerEvents="none"
                  >
                    <circle
                      r="12"
                      fill={v.id.startsWith(b.id + '/') ? '#f4b348' : '#d2e4d8'}
                      stroke="#293c37"
                      strokeWidth="2"
                    />
                    <I size={15} x={-7.5} y={-7.5} color="#243a35" />
                  </g>
                );
              })}
          </g>
        </svg>
        {n && (
          <div className="im-nodecard">
            <strong>{n.name}</strong>
            <button aria-label={t('close')} onClick={() => setFocus(null)}>
              <X size={15} />
            </button>
            <small>{t(n.kind)}</small>
            {n.kind === 'Depot' ? (
              <div>
                {specs.map((sp) => (
                  <span key={sp}>
                    {sp.replace('FT_', '′ ')} <b>{inventory(s, n.id, sp)}</b>
                  </span>
                ))}
              </div>
            ) : (
              <span>
                {t('yard')} ·{' '}
                {
                  s.units.filter(
                    (u) => u.node === n.id && u.parent.kind === 'YardSlot',
                  ).length
                }
              </span>
            )}
          </div>
        )}
      </div>
      <footer className="im-mapfoot">
        <div className="im-legend">
          {(['Truck', 'Rail', 'Barge', 'Vessel'] as const).map((m) => {
            const I = transport[m];
            return (
              <span key={m}>
                <I size={14} color={colors[m]} />
                {t(m)}
              </span>
            );
          })}
        </div>
        <div className="im-routeband">
          <Navigation2 size={17} />
          <div>
            <small>
              {t('selected')} · IM-{1000 + b.id}
            </small>
            <strong>
              {selected.map((id) => places[id].short).join(' → ')}
            </strong>
          </div>
          <button className="im-mapcta" onClick={onDetails}>
            {t('details')} →
          </button>
        </div>
        <div className="im-unlock">
          <Network size={14} />
          {unlocked < 3 ? (
            <>
              {t('next')} · {t(regions[unlocked + 1])}
              <b>
                {s.completed}/{rates.unlockAt[unlocked + 1]}
              </b>
            </>
          ) : (
            <>
              {t('complete')} <b>{s.completed}</b>
            </>
          )}
        </div>
      </footer>
    </section>
  );
}
