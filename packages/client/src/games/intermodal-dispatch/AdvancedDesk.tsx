import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCheck,
  Container,
  Flag,
  Inbox,
  Pause,
  Radio,
  Route,
  Wallet,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext.js';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import type { GameComponentProps } from '../../registry.js';
import {
  act,
  available,
  contractOf,
  dispatch,
  inventory,
  money,
  newDesk,
  stamp,
  tick,
  type Action,
  type BookingOrder,
  type Desk,
  type Plan,
} from './engine.js';
import { contracts, depots, places } from './network.js';
import { translator, type T } from './copy.js';
import TransitMap from './TransitMap.js';
import { Inspector, fmtSpec, message, refno } from './Inspector.js';
import './dispatch.css';
const slot = 'one.intermodal-dispatch.v1';
function restore() {
  try {
    const raw = localStorage.getItem(slot);
    if (raw) {
      const s = JSON.parse(raw) as Desk;
      if (
        s.version === 1 &&
        Number.isFinite(s.now) &&
        Number.isFinite(s.funds) &&
        s.units?.length &&
        s.vehicles &&
        s.orders?.length &&
        s.orders.every(
          (b) =>
            contracts.some((c) => c.id === b.contract) &&
            places[b.drop] &&
            places[b.pickup] &&
            Array.isArray(b.logs) &&
            (!b.unit || s.units.some((u) => u.id === b.unit)),
        )
      )
        return { ...s, speed: 0 };
    }
  } catch {}
  return newDesk();
}
function save(s: Desk) {
  try {
    localStorage.setItem(slot, JSON.stringify({ ...s, speed: 0 }));
  } catch {
    /* Storage can be unavailable in private browsing. */
  }
}
type Filter = 'all' | 'offer' | 'active' | 'closed';
function visible(b: BookingOrder, f: Filter) {
  return (
    f === 'all' ||
    b.status === f ||
    (f === 'active' && b.status === 'recovery') ||
    (f === 'closed' && b.status === 'cancelled')
  );
}
function QueueCard({
  b,
  t,
  selected,
  onClick,
}: {
  b: BookingOrder;
  t: T;
  selected: boolean;
  onClick: () => void;
}) {
  const c = contractOf(b),
    color =
      b.emotion >= 80
        ? '#32765b'
        : b.emotion >= 40
          ? '#b59417'
          : b.emotion >= 15
            ? '#d17821'
            : '#bd4138';
  return (
    <button className="im-card" aria-pressed={selected} onClick={onClick}>
      <span className="im-idline">
        <span>{refno(b)}</span>
        <b>{t(c.region === 'VN' ? 'domestic' : 'intl')}</b>
      </span>
      <strong className="im-od">
        {places[c.origin].name.replace(' DC', '')} <ArrowRight size={14} />{' '}
        {places[c.destination].name.replace(' DC', '')}
      </strong>
      <span className="im-cardmeta">
        <span>
          <Container size={13} />
          {fmtSpec(b)}
        </span>
        <strong>${money(b.freight)}</strong>
      </span>
      <span className="im-patience">
        <span>{t(b.status)}</span>
        <span>
          {t('emotion')} {Math.ceil(b.emotion)}%
        </span>
      </span>
      <span className="im-meter">
        <i style={{ width: b.emotion + '%', background: color }} />
      </span>
    </button>
  );
}
export default function AdvancedDesk({ onBackToHub }: GameComponentProps) {
  const { lang } = useI18n(),
    t = translator(lang);
  const [s, setS] = useState<Desk>(restore),
    [id, setId] = useState(
      () =>
        s.orders.find((b) => b.status === 'active' || b.status === 'recovery')
          ?.id ?? s.orders[0].id,
    ),
    [filter, setFilter] = useState<Filter>('all'),
    [mobile, setMobile] = useState<'queue' | 'map' | 'detail'>('map'),
    [plans, setPlans] = useState<Record<number, Plan>>({});
  const dialog = useRef<HTMLDialogElement>(null),
    latest = useRef(s);
  latest.current = s;
  useEffect(() => {
    let last = performance.now(),
      saved = last;
    const timer = window.setInterval(() => {
      const now = performance.now(),
        delta = Math.min(1, (now - last) / 1000);
      last = now;
      if (!document.hidden) setS((old) => tick(old, delta));
      if (now - saved >= 1500) {
        save(latest.current);
        saved = now;
      }
    }, 250);
    const flush = () => save(latest.current),
      hide = () => {
        if (document.hidden) {
          setS((old) => ({ ...old, speed: 0 }));
          flush();
        }
        last = performance.now();
      };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearInterval(timer);
      flush();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', flush);
    };
  }, []);
  const filtered = s.orders
    .filter((b) => visible(b, filter))
    .sort((a, b) => {
      const rank = (o: BookingOrder) =>
        o.status === 'active' || o.status === 'recovery'
          ? 0
          : o.status === 'offer'
            ? 1
            : 2;
      return rank(a) - rank(b) || (rank(a) === 2 ? b.id - a.id : a.id - b.id);
    });
  const b = s.orders.find((o) => o.id === id) ?? filtered[0] ?? s.orders[0],
    c = contractOf(b);
  const defaultPlan = {
    pickup:
      b.status === 'offer'
        ? (depots(c.origin).find((n) => inventory(s, n.id, b.spec))?.id ??
          b.pickup)
        : b.pickup,
    drop: b.drop,
    route: b.route,
  };
  const plan = plans[b.id] ?? defaultPlan;
  const select = (i: number) => {
    setId(i);
    setMobile('detail');
  };
  const update = (p: Plan) => setPlans((old) => ({ ...old, [b.id]: p }));
  const run = (a: Action) => setS((old) => act(old, b.id, a, plan.drop));
  const accept = () => {
    setS((old) => dispatch(old, b.id, plan));
    setFilter('all');
  };
  const match = (i: number, source: number) => {
    const target = s.orders.find((o) => o.id === i)!;
    setPlans((old) => ({
      ...old,
      [i]: {
        pickup: target.pickup,
        drop: target.drop,
        route: target.route,
        reuse: source,
      },
    }));
    setFilter('all');
    select(i);
  };
  const shown = b.status === 'offer' ? { ...b, ...plan } : b;
  const alert = s.alert && s.now - s.alert.time < 400 ? s.alert : null;
  const pending = s.orders.find(
    (o) => available(s, o, 'lift') || available(s, o, 'return'),
  );
  const notice =
    alert ??
    (pending
      ? {
          id: pending.id,
          key: available(s, pending, 'lift')
            ? ('inYard' as const)
            : ('delivered' as const),
        }
      : null);
  const tab = (f: Filter) => {
    setFilter(f);
    const first = s.orders.find((o) => visible(o, f));
    if (first && !visible(b, f)) setId(first.id);
  };
  return (
    <main className="im-game" data-mobile={mobile}>
      <header className="im-top">
        <button
          className="im-square"
          onClick={onBackToHub}
          title={t('back')}
          aria-label={t('back')}
        >
          <ArrowLeft size={17} />
        </button>
        <div className="im-brandmark">
          <Route size={25} />
        </div>
        <h1>
          Intermodal <em>Dispatch</em>
        </h1>
        <div className="im-stat">
          <Wallet />
          <div>
            <small>{t('funds')}</small>
            <strong>${money(s.funds)}</strong>
          </div>
        </div>
        <div className="im-stat">
          <Flag />
          <div>
            <small>{t('rep')}</small>
            <strong>
              {s.rep}
              <i>/100</i>
            </strong>
          </div>
        </div>
        <div className="im-time">
          <small>{t('clock')} · UTC</small>
          <strong>{stamp(s.now)}</strong>
        </div>
        <div className="im-speeds">
          {[0, 1, 2, 3].map((v) => (
            <button
              key={v}
              aria-pressed={s.speed === v}
              aria-label={v ? v + '×' : t('pause')}
              onClick={() => setS((old) => ({ ...old, speed: v }))}
            >
              {v ? v + '×' : <Pause size={13} />}
            </button>
          ))}
        </div>
        <button
          className="im-square"
          title={t('guide')}
          aria-label={t('guide')}
          onClick={() => {
            setS((old) => ({ ...old, speed: 0 }));
            dialog.current?.showModal();
          }}
        >
          <BookOpen size={16} />
        </button>
        <LanguageToggle />
      </header>
      <div className={'im-ticker' + (alert ? ' alarm' : '')}>
        <Radio size={15} />
        <b>{t('online')}</b>
        <span role="status">
          {notice
            ? message(t, notice.key)
            : s.completed || s.orders.some((o) => o.status === 'active')
              ? t('none')
              : t('ready')}
        </span>
        {notice && (
          <button
            onClick={() => {
              setFilter('all');
              select(notice.id);
            }}
          >
            IM-{1000 + notice.id} ↗
          </button>
        )}
      </div>
      <nav className="im-mobiletabs">
        {(['queue', 'map', 'detail'] as const).map((v) => (
          <button
            key={v}
            aria-pressed={v === mobile}
            onClick={() => setMobile(v)}
          >
            {t(v)}
          </button>
        ))}
      </nav>
      <div className="im-work">
        <aside className="im-left">
          <div className="im-panelhead">
            <span className="im-icon">
              <Inbox size={17} />
            </span>
            <h2>{t('queue')}</h2>
            <b>{s.orders.filter((o) => o.status === 'offer').length}</b>
          </div>
          <div className="im-filters">
            {(['all', 'offer', 'active', 'closed'] as const).map((f) => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => tab(f)}
              >
                {t(f)}
              </button>
            ))}
          </div>
          <div className="im-cards">
            {filtered.length ? (
              filtered.map((o) => (
                <QueueCard
                  key={o.id}
                  b={o}
                  t={t}
                  selected={o.id === b.id}
                  onClick={() => select(o.id)}
                />
              ))
            ) : (
              <p>{t('empty')}</p>
            )}
          </div>
          <div className="im-leftfoot">
            <CheckCheck size={16} />
            {t('complete')}
            <b>{s.completed}</b>
          </div>
        </aside>
        <TransitMap
          key={'map-' + b.id}
          s={s}
          b={shown}
          t={t}
          onDetails={() => setMobile('detail')}
        />
        <Inspector
          key={'details-' + b.id}
          s={s}
          b={b}
          t={t}
          plan={plan}
          setPlan={update}
          accept={accept}
          action={run}
          match={match}
        />
      </div>
      <dialog aria-label={t('guide')} ref={dialog} className="im-dialog">
        <form method="dialog">
          <button aria-label={t('close')} autoFocus>
            <X size={18} />
          </button>
        </form>
        <BookOpen size={28} />
        <h2>{t('guide')}</h2>
        <ol>
          {(['guide1', 'guide2', 'guide3'] as const).map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ol>
      </dialog>
    </main>
  );
}
