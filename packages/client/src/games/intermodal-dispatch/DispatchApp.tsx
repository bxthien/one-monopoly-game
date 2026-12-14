import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  ChevronRight,
  Coins,
  Container,
  Flag,
  MapPinned,
  Package,
  Route,
  Ship,
  SlidersHorizontal,
  TrainFront,
  Truck,
  Undo2,
} from 'lucide-react';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { useI18n } from '../../i18n/I18nContext.js';
import type { GameComponentProps } from '../../registry.js';
import { translator, type TextKey } from './copy.js';
import { depots, places, rates, regions, type Contract } from './network.js';
import {
  advanceTrip,
  carrier,
  chooseTrip,
  city,
  connects,
  firstTrip,
  guidedSlot,
  nextRoutes,
  regionLevel,
  restoreJourney,
  stages,
  tripContract,
  tripReward,
} from './guided.js';
import JourneyScene from './JourneyScene.js';
import './guided.css';
const AdvancedDesk = lazy(() => import('./AdvancedDesk.js'));
export default function DispatchApp({ onBackToHub }: GameComponentProps) {
  const { lang } = useI18n(),
    t = translator(lang);
  const [advanced, setAdvanced] = useState(false);
  const [s, setTrip] = useState(() => {
    try {
      return restoreJourney(localStorage.getItem(guidedSlot));
    } catch {
      return firstTrip();
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(guidedSlot, JSON.stringify(s));
    } catch {
      /* Play remains available without browser storage. */
    }
  }, [s]);
  const c = tripContract(s),
    sea = carrier(c) === 'Vessel',
    step = stages.indexOf(s.stage),
    done = s.stage === 'delivered';
  const origin = city(c.origin),
    destination = city(c.destination),
    station = places[c.routes[0][0]],
    terminal = t(
      station.kind === 'Seaport' ? 'namedPort' : 'namedStation',
    ).replace('{name}', station.name.replace(/ Port$/, '')),
    depot = depots(c.destination)[0].name;
  const names: Record<string, string> = {
    origin,
    destination,
    terminal,
    depot,
  };
  const note = (key: TextKey) =>
    t(key).replace(/\{(\w+)\}/g, (_, name: string) => names[name]);
  const cash = (n: number) =>
    new Intl.NumberFormat(lang, {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(n);
  const title: TextKey[] = [
    'pickTitle',
    sea ? 'seaTitle' : 'railTitle',
    'returnTitle',
    'finishTitle',
  ];
  const body: TextKey[] = ['pickNote', 'moveNote', 'returnNote', 'finishNote'];
  const buttons: TextKey[] = [
    'pickButton',
    sea ? 'seaButton' : 'railButton',
    'returnButton',
  ];
  const Icon = [Truck, sea ? Ship : TrainFront, Undo2, CheckCheck][step];
  const heading = useRef<HTMLHeadingElement>(null),
    interaction = useRef(false);
  useEffect(() => {
    if (interaction.current) {
      heading.current?.focus({ preventScroll: true });
      interaction.current = false;
    }
  }, [s]);
  const go = () => {
    interaction.current = true;
    setTrip((previous) => advanceTrip(previous, s.stage));
  };
  const next = (option: Contract) => {
    interaction.current = true;
    setTrip((previous) => chooseTrip(previous, option.id));
  };
  if (advanced)
    return (
      <div className="jd-advanced">
        <header>
          <button onClick={() => setAdvanced(false)}>
            <ArrowLeft size={16} />
            {t('guided')}
          </button>
          <span>{t('manual')}</span>
        </header>
        <Suspense fallback={<p>{t('manual')}…</p>}>
          <AdvancedDesk onBackToHub={onBackToHub} />
        </Suspense>
      </div>
    );
  return (
    <main className="jd-game">
      <header className="jd-top">
        <div className="jd-topinner">
          <button
            className="jd-back"
            onClick={onBackToHub}
            aria-label={t('back')}
            title={t('back')}
          >
            <ArrowLeft size={18} />
          </button>
          <span className="jd-mark">
            <Route size={22} />
          </span>
          <strong>
            Intermodal <em>Dispatch</em>
          </strong>
          <LanguageToggle />
        </div>
      </header>
      <div className="jd-wrap">
        <div className="jd-head">
          <div>
            <span className="jd-kicker">
              <MapPinned size={14} />
              {t('guided')}
            </span>
            <h1>
              {origin} <ArrowRight aria-hidden="true" /> {destination}
            </h1>
          </div>
          <div className="jd-score">
            <span>
              <Flag size={15} />
              {t('trips')} <b>{s.completed}</b>
            </span>
            <span>
              <Coins size={16} />
              {t('earned')} <b>{cash(s.earnings)}</b>
            </span>
          </div>
        </div>
        <article className="jd-ticket">
          <div className="jd-manifest">
            <span>
              <Package size={16} />
              {t(c.cargo as TextKey)}
            </span>
            <span>
              {t('payment')} <b>{cash(tripReward(s))}</b>
            </span>
          </div>
          <JourneyScene
            key={c.id}
            stage={s.stage}
            sea={sea}
            stops={[origin, terminal, destination, depot]}
            t={t}
          />
          <div className="jd-play">
            <ol className="jd-steps" aria-label={t('steps')}>
              {(['collectShort', 'moveShort', 'emptyShort'] as const).map(
                (k, i) => (
                  <li
                    key={k}
                    aria-current={i === step ? 'step' : undefined}
                    data-done={i < step}
                  >
                    <i>{i < step ? <Check size={12} /> : i + 1}</i>
                    {t(k)}
                  </li>
                ),
              )}
            </ol>
            <div className="jd-instruction">
              <span className="jd-actionicon">
                <Icon size={25} />
              </span>
              <div>
                <h2 tabIndex={-1} ref={heading}>
                  {t(title[step])}
                </h2>
                <p>{note(body[step])}</p>
              </div>
            </div>
            {done ? (
              <>
                <div className="jd-receipt">
                  <strong>+{cash(tripReward(s))}</strong>
                  {s.linked && (
                    <small>
                      {t('returnBonus')} +{cash(rates.reuseBonus)}
                    </small>
                  )}
                  {rates.unlockAt.slice(1).includes(s.completed) && (
                    <span>
                      <Flag size={14} />
                      {t('newArea')} · {t(regions[regionLevel(s.completed)])}
                    </span>
                  )}
                </div>
                <div className="jd-offers">
                  {nextRoutes(s).map((option) => {
                    const bonus = connects(c, option) ? rates.reuseBonus : 0;
                    return (
                      <button key={option.id} onClick={() => next(option)}>
                        <span>
                          <small>
                            {t(option.region)} · {t(option.cargo as TextKey)}
                          </small>
                          <strong>
                            {city(option.origin)} → {city(option.destination)}
                          </strong>
                          <small>
                            {cash(option.freight)}
                            {bonus
                              ? ' + ' + cash(bonus) + ' ' + t('returnBonus')
                              : ''}
                          </small>
                        </span>
                        <ChevronRight size={18} />
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <button className="jd-cta" onClick={go}>
                <Icon size={17} />
                {t(buttons[step])}
                <ArrowRight size={18} />
              </button>
            )}
          </div>
        </article>
        <footer className="jd-footer">
          <small>{t('startEasy')}</small>
          <button onClick={() => setAdvanced(true)}>
            <SlidersHorizontal size={14} />
            {t('manual')}
          </button>
        </footer>
      </div>
    </main>
  );
}
