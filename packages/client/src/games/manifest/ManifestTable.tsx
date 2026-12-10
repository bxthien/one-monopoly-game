import React, { useEffect, useState } from 'react';
import {
  Anchor,
  ArrowRight,
  Clock3,
  Radio,
  RotateCw,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  colors,
  type ManifestCard as Card,
  type CardColor,
} from '@one-games/manifest-shared';
import { TIER_META, TierCrest } from '../../components/RankBadges.js';
import { useI18n } from '../../i18n/I18nContext.js';
import { ManifestCard, inks, emblems } from './ManifestCard.js';
import { signals, useWords, type Word } from './words.js';
import type { useManifestRoom } from './useManifestRoom.js';
import { cue } from './manifestAudio.js';
type Controller = ReturnType<typeof useManifestRoom>;
const positions: Record<number, number[][]> = {
  1: [[50, 12]],
  2: [
    [23, 17],
    [77, 17],
  ],
  3: [
    [14, 35],
    [50, 11],
    [86, 35],
  ],
  4: [
    [13, 48],
    [31, 14],
    [69, 14],
    [87, 48],
  ],
  5: [
    [12, 52],
    [22, 18],
    [50, 9],
    [78, 18],
    [88, 52],
  ],
};
export function ManifestTable({
  ctl,
  onOpenLeaderboard,
}: {
  ctl: Controller;
  onOpenLeaderboard?: () => void;
}) {
  const t = useWords(),
    { lang } = useI18n(),
    r = ctl.table!,
    g = r.game!,
    me = r.seat,
    players = r.members;
  const eloBySeat = new Map((r.eloResults ?? []).map((e) => [e.seat, e]));
  const myEloResult = eloBySeat.get(me);
  const tierRankOrder = [
    'bronze',
    'silver',
    'gold',
    'platinum',
    'diamond',
    'grand_royale',
  ];
  const promoted =
    myEloResult &&
    tierRankOrder.indexOf(myEloResult.tierAfter) >
      tierRankOrder.indexOf(myEloResult.tierBefore);
  const [pending, setPending] = useState<Card | null>(null),
    [social, setSocial] = useState(false),
    [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    cue(g.phase === 'play' ? g.event.kind : 'win');
  }, [g.revision, g.round, r.match]);
  useEffect(() => {
    setPending(null);
  }, [g.turnNumber, g.round, g.phase, r.match]);
  const label = (c: Card) =>
    [
      c.color ? t(c.color) : '',
      typeof c.kind === 'number' ? String(c.kind) : t(c.kind),
    ]
      .filter(Boolean)
      .join(' · ');
  const ordered = players
    .map((_, j) => (j + me + 1) % players.length)
    .filter((j) => j !== me);
  const pos = (i: number) =>
    i === me ? [50, 91] : positions[ordered.length][ordered.indexOf(i)];
  const remaining = Math.max(0, Math.ceil((r.deadline - now) / 1000)),
    myTurn = g.turn === me,
    isDone = g.phase !== 'play',
    event = g.event;
  function avatar(seat: number) {
    const p = players[seat];
    return (
      <div className="mf-seatavatar">
        {p.avatar ? <img src={p.avatar} alt="" /> : <span>{p.name[0]}</span>}
        {p.ranked && <TierCrest tier={p.tier} size={17} />}
      </div>
    );
  }
  const signalText = (idx: number) =>
    signals[idx] ?? t(('chat' + (idx - 6)) as Word);
  const play = (c: Card, color?: CardColor, target?: number) => {
    setPending(null);
    ctl.move({ type: 'play', card: c.id, color, target });
  };
  const selected = pending && g.playable.includes(pending.id) ? pending : null;
  const Direction = g.direction === 1 ? RotateCw : RotateCcw,
    Lane = emblems[g.color];
  const canDraw =
    myTurn &&
    !isDone &&
    !g.drawn &&
    !g.openingWild &&
    (g.pending > 0 || !g.playable.length);
  const publicLabel = t(event.kind === 'catch' ? 'caught' : event.kind);
  const victim = event.target ?? event.seat,
    drawEvent = ['catch', 'challengeWon', 'challengeLost', 'draw'].includes(
      event.kind,
    );
  const motionPos = pos(drawEvent ? victim : event.seat);
  return (
    <section
      className="mf-game"
      style={{ '--lane': inks[g.color] } as React.CSSProperties}
    >
      <div className="mf-railhead">
        <span>
          <Anchor size={16} /> {t('round')}{' '}
          <b>{String(g.round).padStart(2, '0')}</b>
        </span>
        <strong>{t(r.rules.race ? 'race' : 'quick')}</strong>
        <span>
          <Direction size={17} /> {t(g.direction === 1 ? 'cw' : 'ccw')}
        </span>
      </div>
      <div className="mf-chart">
        <div className="mf-lines" />
        <div className="mf-compass" aria-hidden>
          N
        </div>
        {ordered.map((j) => {
          const p = players[j],
            [x, y] = pos(j);
          return (
            <div
              className={'mf-seat ' + (j === g.turn ? 'active' : '')}
              key={j}
              style={
                {
                  left: x + '%',
                  top: y + '%',
                  '--progress':
                    r.deadline && j === g.turn
                      ? Math.min(
                          100,
                          (remaining / (p.bot ? 1.45 : r.rules.timer)) * 100,
                        ) + '%'
                      : '100%',
                } as React.CSSProperties
              }
            >
              {avatar(j)}
              <b>{p.name}</b>
              {p.ranked && p.elo !== null && (
                <span className="mf-seat-elo">{p.elo}</span>
              )}
              <div className="mf-count">
                <i aria-hidden>
                  {Array.from({ length: Math.min(4, g.counts[j]) }, (_, n) => (
                    <em key={n} />
                  ))}
                </i>
                {g.counts[j]}
              </div>
              {ctl.signal?.seat === j && now - ctl.signal.at < 2400 && (
                <small className="mf-bubble">
                  {signalText(ctl.signal.index)}
                </small>
              )}
            </div>
          );
        })}
        <div className="mf-center">
          <div
            className="mf-direction"
            aria-hidden
            style={{
              animationDirection: g.direction === 1 ? 'normal' : 'reverse',
            }}
          />
          <div className="mf-piles">
            <button
              className={'mf-stock ' + (g.pending ? 'shakes' : '')}
              disabled={!canDraw}
              aria-label={t('draw')}
              onClick={() => ctl.move({ type: 'draw' })}
            >
              <ManifestCard />
              <small>{g.stockCount}</small>
            </button>
            <div className="mf-discard" key={g.top.id}>
              <ManifestCard card={g.top} />
            </div>
          </div>
          <div className="mf-lane">
            <Lane size={16} />
            {t(g.openingWild ? 'choose' : g.color)}
            {g.pending > 0 && <b>+{g.pending}</b>}
          </div>
        </div>
        {!isDone && event.kind !== 'deal' && (
          <div
            key={g.revision}
            className="mf-flight"
            aria-hidden
            style={
              {
                '--x': motionPos[0] + '%',
                '--y': motionPos[1] + '%',
              } as React.CSSProperties
            }
          >
            {Array.from(
              {
                length: drawEvent
                  ? Math.min(event.amount ?? 1, 8)
                  : event.kind === 'one' || event.kind === 'pass'
                    ? 0
                    : 1,
              },
              (_, n) => (
                <i
                  key={n}
                  className={drawEvent ? 'out' : ''}
                  style={{ animationDelay: n * 90 + 'ms' }}
                />
              ),
            )}
          </div>
        )}
        <div
          key={'log' + g.revision}
          className={
            'mf-event ' +
            (['four', 'reverse', 'catch', 'one'].includes(event.kind) ||
            g.pending >= 4
              ? 'loud'
              : '')
          }
          role="status"
        >
          <b>{players[event.seat].name}</b> · {publicLabel}
          {event.amount ? ' · ' + event.amount : ''}
          {event.target !== undefined ? ' → ' + players[event.target].name : ''}
        </div>
      </div>
      {isDone ? (
        <section className="mf-result">
          <Trophy size={32} />
          <div>
            <small>{t(g.phase === 'finished' ? 'winner' : 'round')}</small>
            <h2>
              {
                players[g.phase === 'finished' ? g.standings[0] : g.winner!]
                  .name
              }
            </h2>
          </div>
          {promoted && myEloResult && (
            <div className="mf-rankup">
              <Sparkles size={15} />
              <TierCrest tier={myEloResult.tierAfter} size={20} />
              <span>
                {t('rankUp')} {TIER_META[myEloResult.tierAfter].name[lang]}
              </span>
            </div>
          )}
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>{t('seats')}</th>
                <th>{t('penalty')}</th>
                <th>{t('points')}</th>
                {r.eloResults && r.eloResults.length > 0 && <th>{t('elo')}</th>}
              </tr>
            </thead>
            <tbody>
              {g.standings.map((j, n) => {
                const res = eloBySeat.get(j);
                return (
                  <tr key={j}>
                    <td>{n + 1}</td>
                    <td>
                      <span className="mf-res-name">
                        {players[j].ranked && (
                          <TierCrest
                            tier={res?.tierAfter ?? players[j].tier}
                            size={18}
                          />
                        )}
                        {players[j].name}
                      </span>
                    </td>
                    <td>{g.penalties?.[j]}</td>
                    <td>{g.scores[j]}</td>
                    {r.eloResults && r.eloResults.length > 0 && (
                      <td>
                        {res ? (
                          <span className="mf-elo-cell">
                            <b>{res.eloAfter}</b>
                            <em
                              className={
                                'mf-delta ' + (res.delta >= 0 ? 'up' : 'down')
                              }
                            >
                              {res.delta >= 0 ? '+' + res.delta : res.delta}
                            </em>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="mf-result-actions">
            {(g.phase === 'finished' || r.host) && (
              <button
                className="mf-primary"
                disabled={r.voted}
                onClick={ctl.next}
              >
                {t(g.phase === 'round' ? 'next' : r.code ? 'rematch' : 'again')}{' '}
                {r.code && g.phase === 'finished' ? r.votes : ''}
                <ArrowRight size={16} />
              </button>
            )}
            {g.phase === 'finished' && onOpenLeaderboard && (
              <button type="button" onClick={onOpenLeaderboard}>
                <Trophy size={15} />
                {t('leaderboard')}
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="mf-dock">
          <div
            className={'mf-handtop ' + (myTurn ? 'active' : '')}
            style={
              {
                '--progress':
                  r.deadline && r.rules.timer
                    ? Math.min(100, (remaining / r.rules.timer) * 100) + '%'
                    : '100%',
              } as React.CSSProperties
            }
          >
            {avatar(me)}
            <div>
              <small>
                {players[me].name}
                {players[me].ranked && players[me].elo !== null
                  ? ` · ${players[me].elo} ${t('elo')}`
                  : ''}{' '}
                · {t('hand')} · {g.hand.length}
              </small>
              <h2>
                {myTurn ? t('turn') : t('waiting') + ' ' + players[g.turn].name}
              </h2>
            </div>
            <div className="mf-tools">
              {r.deadline > 0 && (
                <span>
                  <Clock3 size={15} /> {remaining}s
                </span>
              )}
              <button
                aria-label={t('social')}
                aria-expanded={social}
                onClick={() => setSocial(!social)}
              >
                <Radio size={17} />
              </button>
            </div>
          </div>
          {social && (
            <div className="mf-signals">
              {Array.from({ length: 10 }, (_, n) => (
                <button
                  key={n}
                  onClick={() => {
                    ctl.social(n);
                    setSocial(false);
                  }}
                >
                  {signalText(n)}
                </button>
              ))}
            </div>
          )}
          <div className="mf-handscroll">
            <div className="mf-hand">
              {g.hand.map((c, n) => (
                <button
                  key={c.id}
                  aria-label={label(c)}
                  disabled={!g.playable.includes(c.id)}
                  style={
                    {
                      '--tilt':
                        Math.min(
                          6,
                          Math.max(-6, (n - (g.hand.length - 1) / 2) * 1.25),
                        ) + 'deg',
                    } as React.CSSProperties
                  }
                  onClick={() =>
                    !c.color ||
                    (g.rules.sevenZero && c.kind === 7 && g.hand.length > 1)
                      ? setPending(c)
                      : play(c)
                  }
                >
                  <ManifestCard card={c} />
                </button>
              ))}
            </div>
          </div>
          <div className="mf-moves">
            {g.openingWild &&
              myTurn &&
              colors.map((c) => {
                const Icon = emblems[c];
                return (
                  <button
                    key={c}
                    onClick={() => ctl.move({ type: 'lane', color: c })}
                  >
                    <Icon size={15} color={inks[c]} />
                    {t(c)}
                  </button>
                );
              })}
            {myTurn && g.drawn ? (
              <>
                <span>{t('drawn')}</span>
                <button onClick={() => ctl.move({ type: 'pass' })}>
                  {t('pass')}
                </button>
              </>
            ) : (
              <button
                disabled={!canDraw}
                onClick={() => ctl.move({ type: 'draw' })}
              >
                {t('draw')} {g.pending ? '+' + g.pending : ''}
              </button>
            )}
            <button
              className="mf-one"
              disabled={
                g.hand.length !== 2 ||
                !g.playable.length ||
                g.called.includes(me)
              }
              onClick={() => ctl.move({ type: 'one' })}
            >
              {t('one')}
            </button>
            {g.vulnerable !== null && g.vulnerable !== me && (
              <button
                className="mf-primary"
                onClick={() => ctl.move({ type: 'catch' })}
              >
                {t('catch')} +2
              </button>
            )}
            {g.canChallenge && (
              <button onClick={() => ctl.move({ type: 'challenge' })}>
                {t('challenge')}
              </button>
            )}
            {ctl.signal?.seat === me && now - ctl.signal.at < 2400 && (
              <strong>{signalText(ctl.signal.index)}</strong>
            )}
          </div>
        </section>
      )}
      {selected && (
        <Choice
          key={selected.id}
          label={t(selected.color ? 'swapChoice' : 'choose')}
          close={() => setPending(null)}
        >
          {!selected.color
            ? colors.map((c) => {
                const Icon = emblems[c];
                return (
                  <button
                    key={c}
                    onClick={() => play(selected, c)}
                    style={{ borderLeft: '6px solid ' + inks[c] }}
                  >
                    <Icon size={20} />
                    {t(c)}
                  </button>
                );
              })
            : ordered.map((j) => (
                <button key={j} onClick={() => play(selected, undefined, j)}>
                  {players[j].name} · {g.counts[j]} {t('cards')}
                </button>
              ))}
        </Choice>
      )}
    </section>
  );
}
export function Choice({
  label,
  children,
  close,
  wide,
}: {
  label: string;
  children: React.ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const t = useWords();
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      className={'mf-dialog' + (wide ? ' wide' : '')}
      ref={ref}
      aria-label={label}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <h2>{label}</h2>
        {children}
        <button onClick={close}>{t('cancel')}</button>
      </section>
    </dialog>
  );
}
