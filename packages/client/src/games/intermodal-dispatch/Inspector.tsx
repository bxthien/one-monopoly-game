import {
  ArrowRight,
  Boxes,
  Check,
  Clock3,
  Container,
  Flag,
  Headphones,
  MessageSquare,
  Route,
  Truck,
  Undo2,
} from 'lucide-react';
import {
  type BookingOrder,
  type Desk,
  type Action,
  type Plan,
  type Message,
  available,
  contractOf,
  eta,
  inventory,
  money,
  quote,
  reuseCandidates,
  stamp,
} from './engine.js';
import { depots, edge, places, rates, routeEdges } from './network.js';
import type { T, TextKey } from './copy.js';
export const refno = (b: BookingOrder) => 'IM-' + (1000 + b.id);
export const fmtSpec = (b: BookingOrder) => b.spec.replace('FT_', '′ ');
export function message(t: T, key: Message) {
  return t(
    key === 'cancelled'
      ? 'cancelledMsg'
      : key === 'charter'
        ? 'charterMsg'
        : key,
  );
}
export function stage(b: BookingOrder) {
  switch (b.phase) {
    case 'EMPTY_AT_DEPOT':
    case 'MOVING_TO_STUFF':
      return 0;
    case 'STUFFING':
    case 'MOVING_TO_TERMINAL':
      return 1;
    case 'CUSTOMS_CHECK':
    case 'IN_YARD_WAITING':
      return 2;
    case 'ON_TRANSIT_LINEHAUL':
    case 'AT_DEST_TERMINAL':
      return 3;
    default:
      return 4;
  }
}
const stepKeys: TextKey[] = ['p0', 'p1', 'p2', 'p3', 'p4'];
export function Inspector({
  s,
  b,
  t,
  plan,
  setPlan,
  accept,
  action,
  match,
}: {
  s: Desk;
  b: BookingOrder;
  t: T;
  plan: Plan;
  setPlan: (p: Plan) => void;
  accept: () => void;
  action: (a: Action) => void;
  match: (id: number, reuse: number) => void;
}) {
  const c = contractOf(b),
    off = b.status === 'offer',
    live = b.status === 'active',
    p = c.routes[off ? plan.route : b.route],
    pick = off ? plan.pickup : b.pickup,
    drop = plan.drop;
  const comparison = quote(
      c,
      off ? plan.route : b.route,
      pick,
      drop,
      s.now,
      !!plan.reuse,
    ),
    arrival = off ? comparison.eta : eta(s, b);
  const reuses = off ? reuseCandidates(s, b) : [],
    yard = live && ['IN_YARD_WAITING', 'CUSTOMS_CHECK'].includes(b.phase),
    returning = available(s, b, 'return');
  const pair = returning
    ? s.orders.find(
        (o) =>
          o.status === 'offer' &&
          reuseCandidates(s, o).some((source) => source.id === b.id),
      )
    : null;
  const legs = [
    places[pick].name + ' → ' + places[c.origin].name,
    places[c.origin].name + ' → ' + places[p[0]].name,
    places[p[Math.min(b.leg, p.length - 2)]].name,
    p.map((n) => places[n].name).join(' → '),
    places[c.destination].name + ' → ' + places[drop].name,
  ];
  const step = stage(b),
    past = ['closed', 'cancelled'].includes(b.status);
  const cost = (n: number) => '$' + money(n);
  const currentUnit = s.units.find((u) => u.id === b.unit);
  const vehicle =
    currentUnit?.parent.kind === 'Vehicle'
      ? s.vehicles[currentUnit.parent.id]
      : undefined;
  const currentLabel = yard
    ? b.phase === 'CUSTOMS_CHECK'
      ? t('customs')
      : b.work === 'loaded'
        ? t('awaitDeparture')
        : b.work === 'lifting'
          ? t('lifting')
          : t('handling')
    : vehicle
      ? t(vehicle.mode)
      : b.phase === 'STUFFING'
        ? t('stuff')
        : b.phase === 'AT_DEST_TERMINAL'
          ? t('unload')
          : b.phase === 'DELIVERING_TO_CONSIGNEE'
            ? t('strip')
            : t('p4');
  const finish = yard && b.work === 'loaded' ? b.departure : b.end;
  const fraction =
    finish > b.at
      ? Math.max(0, Math.min(1, (s.now - b.at) / (finish - b.at)))
      : 0;
  const routeTitle = (r: string[]) => {
    const modes = routeEdges(r);
    if (c.region === 'EU')
      return t(modes.some((e) => e.mode === 'Vessel') ? 'suez' : 'eurasia');
    if (c.region === 'US')
      return t('pacific') + (r.includes('CHI') ? ' + ' + t('doubleStack') : '');
    return [...new Set(modes.map((e) => t(e.mode)))].join(' + ');
  };
  const returnSelector = (
    <label>
      {t('drop')}
      <select
        aria-label={t('drop')}
        value={drop}
        onChange={(e) => setPlan({ ...plan, drop: e.target.value })}
      >
        {depots(c.destination).map((n) => (
          <option key={n.id} value={n.id}>
            {n.name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <aside className="im-right" aria-label={t('detail')}>
      <div className="im-panelhead">
        <span className="im-icon">
          <Headphones size={17} />
        </span>
        <h2>{t('detail')}</h2>
      </div>
      <div className="im-inside">
        <div className="im-idline">
          <span>{refno(b)}</span>
          <b>{t(b.status)}</b>
        </div>
        <h3 className="im-customer">{b.customer}</h3>
        <p className="im-sub">
          <Container size={14} /> {fmtSpec(b)} · {t(c.cargo as TextKey)}
        </p>
        {live && (
          <div className="im-current">
            <small>
              {t('now')} · {step + 1}/5
            </small>
            <strong>{currentLabel}</strong>
            <span>
              {vehicle
                ? places[vehicle.from].name + ' → ' + places[vehicle.to].name
                : currentUnit
                  ? places[currentUnit.node].name
                  : ''}
            </span>
            {finish > s.now && (
              <progress aria-label={t('progress')} max={1} value={fraction} />
            )}
          </div>
        )}
        {off && (
          <div className="im-form">
            <label>
              {t('route')}
              <select
                value={plan.route}
                onChange={(e) =>
                  setPlan({ ...plan, route: Number(e.target.value) })
                }
              >
                {c.routes.map((r, i) => (
                  <option key={i} value={i}>
                    {routeTitle(r)} · {r.map((n) => places[n].short).join('–')}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('pickup')}
              <select
                value={plan.reuse ? 'reuse-' + plan.reuse : plan.pickup}
                onChange={(e) => {
                  const v = e.target.value;
                  setPlan(
                    v.startsWith('reuse-')
                      ? { ...plan, reuse: Number(v.slice(6)) }
                      : { ...plan, pickup: v, reuse: undefined },
                  );
                }}
              >
                {depots(c.origin).map((n) => (
                  <option
                    key={n.id}
                    value={n.id}
                    disabled={!inventory(s, n.id, b.spec)}
                  >
                    {n.name} · {inventory(s, n.id, b.spec)} {t('units')}
                  </option>
                ))}
                {reuses.map((source) => (
                  <option key={source.id} value={'reuse-' + source.id}>
                    {t('reuse')} {refno(source)} (+{cost(rates.reuseBonus)})
                  </option>
                ))}
              </select>
            </label>
            {returnSelector}
          </div>
        )}
        <dl className="im-facts">
          <div>
            <dt>{t('freight')}</dt>
            <dd>{cost(b.freight)}</dd>
          </div>
          <div>
            <dt>{t('cost')}</dt>
            <dd>{cost(off ? comparison.cost : b.cost)}</dd>
          </div>
          {!off && (
            <div>
              <dt>{t('fees')}</dt>
              <dd>{cost(b.fees)}</dd>
            </div>
          )}
          {past && (
            <>
              <div>
                <dt>{t('paid')}</dt>
                <dd>{cost(b.paid)}</dd>
              </div>
              <div>
                <dt>{t('profit')}</dt>
                <dd>{cost(b.paid - b.cost - b.fees)}</dd>
              </div>
            </>
          )}
        </dl>
        {b.status !== 'recovery' && b.status !== 'cancelled' && (
          <div className="im-timing">
            <div>
              <span>
                <Clock3 size={13} />
                {t('eta')}
              </span>
              <strong className={arrival > b.deadline ? 'im-late' : ''}>
                {stamp(arrival)}
              </strong>
            </div>
            <div>
              <span>
                <Flag size={13} />
                {t('deadline')}
              </span>
              <strong>{stamp(b.deadline)}</strong>
            </div>
          </div>
        )}
        {off && (
          <button
            className="im-primary"
            disabled={
              plan.reuse
                ? !reuses.some((o) => o.id === plan.reuse)
                : !inventory(s, pick, b.spec)
            }
            onClick={accept}
          >
            <Truck size={17} />
            {t('accept')}
            <ArrowRight size={15} />
          </button>
        )}
        {yard && (
          <div className="im-job">
            <h4>
              <Boxes size={16} />
              {t('terminal')}
            </h4>
            <div>
              {t('cutoffTime')} <b>{stamp(b.cutoff)}</b>
            </div>
            <div>
              {t('departure')} <b>{stamp(b.departure)}</b>
            </div>
            <p>
              {b.phase === 'CUSTOMS_CHECK'
                ? t('customs')
                : b.work === 'idle'
                  ? t('waiting')
                  : t(
                      b.work === 'queue'
                        ? 'queued'
                        : b.work === 'lifting'
                          ? 'lifting'
                          : 'loaded',
                    )}
            </p>
            {available(s, b, 'lift') && (
              <button className="im-primary" onClick={() => action('lift')}>
                <Boxes size={16} />
                {t('lift')}
              </button>
            )}
          </div>
        )}
        {returning && (
          <div className="im-job">
            <p>{t('waitingReturn')}</p>
            {returnSelector}
            <button className="im-primary" onClick={() => action('return')}>
              <Undo2 size={16} />
              {t('return')}
            </button>
            {pair && (
              <button
                className="im-action"
                onClick={() => match(pair.id, b.id)}
              >
                {t('returnOffer')} · +{cost(rates.reuseBonus)}
              </button>
            )}
          </div>
        )}
        {b.status === 'recovery' && (
          <p className="im-job">{t('recoveryNote')}</p>
        )}
        {live && (
          <div className="im-actions">
            {(['express', 'charter', 'reassure'] as const).map((a) => (
              <button
                key={a}
                className="im-action"
                disabled={!available(s, b, a)}
                onClick={() => action(a)}
              >
                {t(a)}{' '}
                <small>
                  {a === 'reassure'
                    ? rates.reassureRep + ' ' + t('rep')
                    : '$' + rates[a]}
                </small>
              </button>
            ))}
          </div>
        )}
        <div className="im-sectiontitle">
          <Route size={15} />
          <h4>{t('steps')}</h4>
        </div>
        <ol className="im-legs">
          {stepKeys.map((key, i) => (
            <li
              key={key}
              data-state={
                past || (!off && i < step)
                  ? 'done'
                  : !off && step === i
                    ? 'current'
                    : 'later'
              }
            >
              <i>{past || (!off && i < step) ? <Check size={10} /> : i + 1}</i>
              <div>
                <strong>{t(key)}</strong>
                <small>{legs[i]}</small>
              </div>
            </li>
          ))}
        </ol>
        <div className="im-sectiontitle">
          <MessageSquare size={15} />
          <h4>{t('chat')}</h4>
        </div>
        <div className="im-log">
          {b.logs
            .slice(-6)
            .reverse()
            .map((l, i) => (
              <article key={l.time + '-' + l.key + i}>
                <small>
                  {[
                    'received',
                    'anxious',
                    'frustrated',
                    'furious',
                    'delivered',
                    'calmed',
                    'cancelled',
                  ].includes(l.key)
                    ? b.customer
                    : t('ops')}{' '}
                  · {stamp(l.time)}
                </small>
                <p>{message(t, l.key)}</p>
              </article>
            ))}
        </div>
      </div>
    </aside>
  );
}
