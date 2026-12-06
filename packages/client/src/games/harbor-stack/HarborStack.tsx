/// <reference types="vite/client" />
import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  ArrowLeft,
  ArrowDown,
  Check,
  Container,
  LockKeyhole,
  Pause,
  Play,
  Users,
  Volume2,
  VolumeX,
  House,
  Store,
  Building2,
  Warehouse,
} from 'lucide-react';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { useI18n } from '../../i18n/I18nContext.js';
import type { GameComponentProps } from '../../registry.js';
import {
  berths,
  land,
  loadWidth,
  readPort,
  saveKey,
  type Load,
  type Progress,
} from './campaign.js';
import { createHarbor, tier } from './harborScene.js';
import { dockAudio } from './dockAudio.js';
import { flatHarbor } from './flatHarbor.js';
import { harborWords } from './words.js';
import './harbor.css';

function newRun() {
  return { loads: [] as Load[], time: 0, x: 0, dropTime: -1, streak: 0, best: 0, done: false };
}
type Screen = 'map' | 'play' | 'result';
type Feedback = 'aim' | 'perfect' | 'placed' | 'miss';

export default function HarborStack({ onBackToHub }: GameComponentProps) {
  const { lang } = useI18n(),
    t = harborWords(lang);
  const [port, setPort] = useState(readPort);
  const [stage, setStage] = useState(() => Math.min(port.plots.length, 3));
  const [screen, setScreen] = useState<Screen>('map');
  const [paused, setPaused] = useState(false);
  const [count, setCount] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>('aim');
  const [offline, setOffline] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [arrival, setArrival] = useState<number | null>(null);
  const [sound, setSound] = useState(() => {
    try {
      return localStorage.getItem('harbor-sound') !== 'off';
    } catch {
      return true;
    }
  });
  const [audio] = useState(dockAudio);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => () => audio.dispose(), [audio]);
  function toggleSound() {
    if (!sound) audio.wake();
    setSound(!sound);
    try {
      localStorage.setItem('harbor-sound', sound ? 'off' : 'on');
    } catch {
      /* Device storage is optional. */
    }
  }
  const host = useRef<HTMLDivElement>(null),
    run = useRef(newRun());
  const playing = screen === 'play',
    mission = berths[stage];
  const population = berths.slice(0, port.plots.length).reduce((sum, b) => sum + b.residents, 0);

  function save(next: Progress) {
    setPort(next);
    try {
      localStorage.setItem(saveKey, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }
  function place(plot: number) {
    if (!port.pending || port.plots.includes(plot)) return;
    const plots = [...port.plots, plot];
    setArrival(plot);
    if (sound) {
      audio.wake();
      audio.arrive();
    }
    save({ ...port, plots, pending: false });
    setStage(Math.min(plots.length, 3));
    setScreen('map');
  }
  function finish(best: number) {
    save({
      ...port,
      pending: stage === port.plots.length,
      best: port.best.map((score, i) => (i === stage ? Math.max(score, best) : score)),
    });
    setScreen('result');
  }
  function start() {
    setArrival(null);
    if (sound) audio.wake();
    run.current = newRun();
    setCount(0);
    setFeedback('aim');
    setPaused(false);
    setScreen('play');
  }
  function drop() {
    const r = run.current;
    if (playing && !paused && !r.done && r.dropTime < 0) {
      r.dropTime = 0;
      if (soundRef.current) {
        audio.wake();
        audio.release();
      }
    }
  }
  const actions = useRef({ finish, place, paused });
  actions.current = { finish, place, paused };

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const controller = new AbortController();
    navigator.serviceWorker
      .register('/harbor-stack-sw.js', { scope: '/harbor-stack' })
      .then((registration) => {
        const worker = registration.active ?? registration.installing ?? registration.waiting;
        if (!worker || controller.signal.aborted) return;
        const report = () => {
          if (worker.state === 'activated') setOffline(true);
        };
        worker.addEventListener('statechange', report, { signal: controller.signal });
        report();
      })
      .catch(() => {});
    return () => {
      controller.abort();
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    function hide() {
      if (document.hidden) setPaused(true);
    }
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [playing]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !playing ||
        e.code !== 'Space' ||
        (e.target instanceof Element && e.target.closest('button,a,input,select,[role="menu"]'))
      )
        return;
      e.preventDefault();
      if (!e.repeat) drop();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [playing, paused]);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let canvas = document.createElement('canvas');
    node.replaceChildren(canvas);
    let scene: ReturnType<typeof createHarbor>;
    try {
      scene = createHarbor(canvas, playing, port.plots, (n) => actions.current.place(n), arrival);
    } catch {
      canvas = document.createElement('canvas');
      node.replaceChildren(canvas);
      scene = flatHarbor(canvas, playing, port.plots);
    }
    let frame = 0,
      previous = performance.now();
    const r = run.current;
    function tick(now: number) {
      const dt = Math.min(0.06, (now - previous) / 1000);
      previous = now;
      const n = r.loads.length,
        width = loadWidth(stage, n);
      const below = r.loads[n - 1] ?? { x: 0, width: 3 };
      const falling = r.dropTime >= 0,
        top = (n + 0.5) * tier,
        lift = 1.85;
      if (!document.hidden && (!playing || !actions.current.paused) && (!playing || !r.done)) {
        r.time += dt;
        if (playing && !falling) r.x = Math.sin(r.time * berths[stage].speed) * 3.05;
        if (playing && falling) r.dropTime += dt;
      }
      const fraction = falling ? Math.min(1, r.dropTime / 0.38) : 0;
      scene.draw(
        {
          x: r.x,
          y: top + lift * (1 - fraction * fraction),
          width,
          count: n,
          time: r.time,
          released: falling,
        },
        r.loads,
      );
      if (playing && falling && fraction === 1 && !r.done) {
        r.dropTime = -1;
        const landed = land(r.x, width, below);
        if (landed) {
          const perfect = landed.x === below.x;
          if (soundRef.current) audio.landed(perfect);
          r.streak = perfect ? r.streak + 1 : 0;
          r.best = Math.max(r.best, r.streak);
          r.loads.push(landed);
          setCount(r.loads.length);
          setFeedback(perfect ? 'perfect' : 'placed');
          if (r.loads.length === berths[stage].target) {
            r.done = true;
            actions.current.finish(r.best);
          }
        } else {
          r.streak = 0;
          setFeedback('miss');
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      scene.dispose();
      canvas.remove();
    };
  }, [playing, stage, port.plots, arrival, audio]);

  const claiming = port.pending && !playing;
  const facilities = [House, Store, Building2, Warehouse];
  const Facility = facilities[stage];
  const latest = port.plots.length - 1;
  return (
    <main className="harbor">
      <header className="hs-nav">
        <button onClick={onBackToHub}>
          <ArrowLeft size={16} />
          {t.hub}
        </button>
        <div className="hs-toolbar">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={t.sound}
            title={t.sound}
            aria-pressed={sound}
          >
            {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <LanguageToggle variant="light" />
        </div>
      </header>
      <div className="hs-heading">
        <div>
          <h1>{t.title}</h1>
          <p>{t.goals}</p>
        </div>
        <div className="hs-totals">
          <span>
            <Users />
            {population}/100 <small>{t.citizens}</small>
          </span>
          <span>
            <Anchor />
            {Math.min(4, port.plots.length + 1)}/4 <small>{t.berths}</small>
          </span>
        </div>
      </div>
      <div className="hs-layout">
        <section className="hs-board">
          <div className="hs-bar">
            <h2>{playing ? t.names[stage] : t.map}</h2>
            {playing ? (
              <button aria-label={paused ? t.resume : t.pause} onClick={() => setPaused(!paused)}>
                {paused ? <Play /> : <Pause />}
              </button>
            ) : (
              <Anchor />
            )}
          </div>
          <div
            className={'hs-water' + (playing ? ' hs-active' : '')}
            ref={host}
            onClick={drop}
            aria-label={playing ? t.names[stage] : t.map}
          />
          {!playing && arrival !== null && latest >= 0 && (
            <div className="hs-arrival" role="status">
              <Check size={18} />
              <strong>{t.buildings[latest]}</strong>
              {berths[latest].residents > 0 && (
                <span>
                  +{berths[latest].residents} {t.citizens.toLowerCase()}
                </span>
              )}
            </div>
          )}
          {playing && (
            <div className="hs-controls">
              <div>
                <strong>
                  {t.cargo} {count}/{mission.target}
                </strong>
                <span role="status" className={'hs-response hs-' + feedback}>
                  {paused ? t.paused : t[feedback]}
                  {!paused &&
                    feedback === 'perfect' &&
                    run.current.streak > 1 &&
                    ' ×' + run.current.streak}
                </span>
              </div>
              <button className="hs-primary" onClick={paused ? () => setPaused(false) : drop}>
                {paused ? <Play /> : <ArrowDown />}
                {paused ? t.resume : t.drop}
              </button>
            </div>
          )}
        </section>
        <aside className="hs-side">
          <section className="hs-card">
            <div className="hs-kicker">
              <Container size={16} />
              {claiming ? t.reward : screen === 'result' ? t.result : t.chart}
            </div>
            <h2>
              {claiming
                ? t.buildings[port.plots.length]
                : port.plots.length === 4 && !playing && screen !== 'result'
                  ? t.finish
                  : t.names[stage]}
            </h2>
            {claiming ? (
              <>
                <p>
                  {t.choose}
                  {berths[port.plots.length].residents > 0 &&
                    ' · +' + berths[port.plots.length].residents + ' ' + t.citizens.toLowerCase()}
                </p>
                <div className="hs-plots">
                  {[0, 1, 2, 3].map((p) => (
                    <button key={p} disabled={port.plots.includes(p)} onClick={() => place(p)}>
                      {t.plot} {p + 1}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p>{t.tips[stage]}</p>
                {stage >= port.plots.length && (
                  <div className="hs-reward">
                    <Facility size={24} />
                    <div>
                      <small>{t.reward}</small>
                      <strong>{t.buildings[stage]}</strong>
                    </div>
                  </div>
                )}
                <div className="hs-detail">
                  <span>{t.cargo}</span>
                  <b>
                    {playing ? count + '/' : ''}
                    {mission.target}
                  </b>
                </div>
                <div className="hs-detail">
                  <span>{t.best}</span>
                  <b>{playing ? Math.max(port.best[stage], run.current.best) : port.best[stage]}</b>
                </div>
                {!playing && (
                  <button className="hs-primary" onClick={start}>
                    <Play size={16} />
                    {stage < port.plots.length ? t.replay : t.start}
                  </button>
                )}
              </>
            )}
          </section>
          <section className="hs-card hs-chart">
            <h3>{t.chart}</h3>
            {berths.map((_, i) => (
              <button
                key={i}
                disabled={playing || claiming || i > port.plots.length}
                aria-current={i === stage ? 'step' : undefined}
                onClick={() => {
                  setArrival(null);
                  setStage(i);
                  setScreen('map');
                }}
              >
                <span className="hs-marker">
                  {i < port.plots.length ? (
                    <Check />
                  ) : i > port.plots.length ? (
                    <LockKeyhole />
                  ) : (
                    <Anchor />
                  )}
                </span>
                <span>
                  {t.names[i]}
                  <small>{t.buildings[i]}</small>
                </span>
              </button>
            ))}
          </section>
        </aside>
      </div>
      <footer>{storageError ? t.storage : offline ? t.saved : ''}</footer>
    </main>
  );
}
