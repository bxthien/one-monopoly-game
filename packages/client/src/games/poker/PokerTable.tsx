import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  categories,
  computeSidePots,
  equity,
  evaluate,
  getRankTier,
  type CardBackStyle,
  type EloResultEntry,
  type PublicPokerState,
  type PokerAction,
} from '@one-games/poker-shared';
import { CustomCard } from './CustomCard.js';
import { Crown, Sparkles } from 'lucide-react';
import { ChipStack, SeatChips } from './ChipStack.js';
import { ActionBar } from './ActionBar.js';
import type { RoomMemberView } from './usePokerRoom.js';
import { useWords } from './words.js';
import { sound } from './pokerAudio.js';
export function PokerTable({
  s,
  i,
  back,
  pro,
  deadline,
  act,
  next,
  lobby,
  host,
  react,
  reaction,
  members,
  ranked,
  eloSummary,
}: {
  s: PublicPokerState;
  i: number;
  back: CardBackStyle;
  pro: boolean;
  deadline: number;
  act: (a: PokerAction) => void;
  next: () => void;
  lobby: () => void;
  host: boolean;
  react: (t: string) => void;
  reaction: { seat: number; text: string; at: number } | null;
  members?: RoomMemberView[];
  ranked?: boolean;
  eloSummary?: EloResultEntry[] | null;
}) {
  const { t, handName } = useWords(),
    [now, setNow] = useState(Date.now),
    finished = s.phase === 'showdown',
    champ =
      finished &&
      !s.options.rebuy &&
      s.seats.filter((p) => p.chips).length === 1,
    hero = s.seats[i],
    champion = champ ? s.seats.find((p) => p.chips > 0) : null;
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 300);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    sound(finished ? 'win' : s.allInRunout ? 'beat' : 'deal');
  }, [s.hand, s.phase, s.allInRunout]);
  useEffect(() => {
    if (s.actor === i) sound('turn');
  }, [s.actor, i]);
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  useEffect(() => {
    if (s.actor === i && remaining > 0 && remaining <= 5) sound('tick');
  }, [remaining, s.actor, i]);
  const contenders = s.seats.filter((p) => !p.folded && p.holeCards);
  const odds = useMemo(
    () =>
      s.allInRunout
        ? equity(
            contenders.map((p) => p.holeCards!),
            s.board,
          )
        : [],
    [s.allInRunout, s.phase, s.hand],
  );
  const highlight = new Set<string>();
  const key = (c: { rank: number; suit: string }) => c.rank + c.suit;
  if (s.contested)
    for (const [j, p] of s.seats.entries()) {
      if (p.holeCards && s.payouts[j] > 0) {
        const cards = [...p.holeCards, ...s.board];
        evaluate(cards).indices.forEach((idx) =>
          highlight.add(key(cards[idx])),
        );
      }
    }
  const lastBoard = useRef(s.board.length),
    priorBets = useRef(s.seats.map((p) => p.bet));
  const [flights, setFlights] = useState<
    { j: number; amount: number; out: boolean }[]
  >([]);
  useEffect(() => {
    if (finished)
      setFlights(
        s.payouts.flatMap((amount, j) =>
          amount ? [{ j, amount, out: true }] : [],
        ),
      );
    else if (s.board.length > lastBoard.current)
      setFlights(
        priorBets.current.flatMap((amount, j) =>
          amount ? [{ j, amount, out: false }] : [],
        ),
      );
    else setFlights([]);
    lastBoard.current = s.board.length;
  }, [s.hand, s.phase]);
  useEffect(() => {
    priorBets.current = s.seats.map((p) => p.bet);
  }, [s]);
  useEffect(() => {
    if (s.lastAction) sound(s.lastAction.type);
  }, [s.hand, s.lastAction?.sequence]);
  const pots = finished ? s.pots : computeSidePots(s);
  const total = s.seats.reduce((v, p) => v + p.total, 0);
  const slots = [
    [50, 92],
    [11, 67],
    [15, 22],
    [50, 8],
    [85, 22],
    [89, 67],
  ];
  const layouts: Record<number, number[]> = {
    2: [0, 3],
    3: [0, 2, 4],
    4: [0, 1, 3, 5],
    5: [0, 1, 2, 4, 5],
    6: [0, 1, 2, 3, 4, 5],
  };
  const hand = hero.holeCards?.length
    ? evaluate([...hero.holeCards, ...s.board])
    : null;
  return (
    <>
      <div className="pr-tablehead">
        <span>
          {t('hand')} <b>{String(s.hand).padStart(2, '0')}</b>
          {ranked && <em className="pr-ranked-tag">★ {t('ranked')}</em>}
        </span>
        <strong>{t(s.phase === 'turn' ? 'turnStreet' : s.phase)}</strong>
        <span>
          {t('blinds')} {s.blind / 2} / {s.blind}
        </span>
      </div>
      <div className={'pr-stage ' + (s.allInRunout ? 'spot' : '')}>
        <div className="pr-rail">
          <div className="pr-felt" />
        </div>
        {flights.map((f) => {
          const pos =
            slots[
              layouts[s.seats.length][
                (f.j - i + s.seats.length) % s.seats.length
              ]
            ];
          return (
            <span
              aria-hidden
              key={s.hand + s.phase + f.j}
              className={'pr-flight ' + (f.out ? 'out' : 'in')}
              style={
                {
                  '--seat-x': pos[0] + '%',
                  '--seat-y': pos[1] + '%',
                } as React.CSSProperties
              }
            >
              <ChipStack amount={f.amount} />
            </span>
          );
        })}
        <div className="pr-shoe" aria-hidden>
          <CustomCard back={back} />
        </div>
        <div className="pr-community">
          <div className="pr-pot" key={s.phase}>
            <ChipStack amount={total} />
            <span>
              {t('betPot')} <b>{total.toLocaleString()}</b>
            </span>
          </div>
          <div className="pr-board">
            {Array.from({ length: 5 }, (_, n) =>
              s.board[n] ? (
                <CustomCard
                  key={key(s.board[n])}
                  card={s.board[n]}
                  pro={pro}
                  win={highlight.has(key(s.board[n]))}
                  dim={!!highlight.size && !highlight.has(key(s.board[n]))}
                  delay={n * 55}
                />
              ) : (
                <span key={n} className="pr-slot">
                  ◇
                </span>
              ),
            )}
          </div>
          <small>
            {s.allInRunout
              ? t('run')
              : pots.length > 1 && s.seats.some((p) => !p.chips)
                ? pots
                    .map((p, n) => (n ? t('side') : t('pot')) + ' ' + p.amount)
                    .join(' · ')
                : 'TEXAS HOLD’EM'}
          </small>
        </div>
        {s.seats.map((p, j) => {
          const pos =
              slots[
                layouts[s.seats.length][
                  (j - i + s.seats.length) % s.seats.length
                ]
              ],
            active = j === s.actor,
            win = finished && s.payouts[j] > 0,
            odd = odds[contenders.indexOf(p)];
          return (
            <div
              key={j}
              className={
                'pr-seat ' +
                (active ? 'active ' : '') +
                (p.folded ? 'folded ' : '') +
                (j === i ? 'hero ' : '') +
                (win ? 'winner' : '')
              }
              style={
                {
                  '--seat-x': pos[0] + 'cqw',
                  top: pos[1] + '%',
                  '--from-x': 67 - pos[0] + 'cqw',
                  '--from-y': 33 - pos[1] + 'cqh',
                } as React.CSSProperties
              }
            >
              <div className="pr-hole" key={s.hand}>
                {p.holeCards?.length || (!p.folded && p.holeCards === null)
                  ? [0, 1].map((n) => {
                      const c = p.holeCards?.[n];
                      return (
                        <CustomCard
                          key={n}
                          card={c}
                          back={back}
                          pro={pro}
                          delay={90 * (n * s.seats.length + j)}
                          win={!!c && highlight.has(key(c))}
                          dim={
                            !!highlight.size && (!c || !highlight.has(key(c)))
                          }
                        />
                      );
                    })
                  : null}
              </div>
              <div className="pr-plaque">
                <i
                  className="pr-avatar"
                  style={
                    {
                      '--ring':
                        deadline && active
                          ? Math.min(
                              100,
                              (remaining / (p.bot ? 1.6 : s.options.timer)) *
                                100,
                            ) + '%'
                          : '100%',
                    } as React.CSSProperties
                  }
                >
                  {members?.[j]?.avatarUrl ? (
                    <img
                      src={members[j].avatarUrl!}
                      alt={p.name}
                      className="pr-avatar-img"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    p.name.slice(0, 1).toUpperCase()
                  )}
                </i>
                <span>
                  <b>
                    {p.name}
                    {members?.[j]?.elo != null && (
                      <em
                        className="pr-seat-elo"
                        style={{ color: getRankTier(members[j].elo!).color }}
                      >
                        {members[j].elo}
                      </em>
                    )}
                  </b>
                  <em>{p.chips.toLocaleString()}</em>
                </span>
                <small>
                  {[
                    j === s.dealer ? 'D' : '',
                    j === s.sb ? 'SB' : '',
                    j === s.bb ? 'BB' : '',
                  ]
                    .filter(Boolean)
                    .join('·')}
                </small>
              </div>
              <SeatChips amount={p.chips} />
              {!finished && s.lastAction?.seat === j && (
                <i className="pr-last">{t(s.lastAction.type)}</i>
              )}
              {p.bet > 0 && !finished && (
                <span key={p.bet} className="pr-bet">
                  <ChipStack amount={p.bet} />
                  {p.bet}
                </span>
              )}
              {active && deadline > 0 && <sup>{remaining}s</sup>}
              {odd && (
                <sup>
                  {Math.round(odd.win * 100)}% {t('win')} ·{' '}
                  {Math.round(odd.tie * 100)}% {t('tie')}
                </sup>
              )}
              {win && (
                <sup className="pr-award">
                  <ChipStack amount={s.payouts[j]} />+{s.payouts[j]}
                </sup>
              )}
              {reaction?.seat === j && now - reaction.at < 2600 && (
                <strong key={reaction.at} className="pr-reaction">
                  {reaction.text}
                </strong>
              )}
            </div>
          );
        })}
      </div>
      <section className="pr-dock">
        <div className="pr-status">
          <strong>
            {champ
              ? t('champ') + ' · ' + s.seats.find((p) => p.chips)!.name
              : finished
                ? s.seats
                    .filter((_, j) => s.payouts[j] > 0)
                    .map((p) => p.name)
                    .join(' & ') +
                  ' · ' +
                  t('won')
                : s.actor === i
                  ? t('turn')
                  : s.allInRunout
                    ? t('run')
                    : t('wait')}
          </strong>
          {hand && (
            <span>
              {t('strength')} · {handName(categories.indexOf(hand.category))}
            </span>
          )}
        </div>
        {finished ? (
          <div className="pr-end">
            {champion && (
              <div className="pr-champion">
                <Crown size={30} />
                <h2>{champion.name}</h2>
                <p>{t('champ')}</p>
                <small>
                  {t('won')} {champion.wins} · {t('big')} {champion.biggest} ·{' '}
                  {t('best')} {handName(Math.floor(champion.best / 15 ** 5))}
                </small>
                {eloSummary && eloSummary.length > 0 && (
                  <div className="pr-elo-results" data-testid="poker-elo-summary">
                    <div className="pr-elo-results-head">{t('eloResults')}</div>
                    <ul>
                      {eloSummary.map((r) => {
                        const tier = getRankTier(r.eloAfter);
                        return (
                          <li key={r.userId}>
                            <span className="pr-elo-place">#{r.placement}</span>
                            <span className="pr-elo-player">{r.name}</span>
                            <span className="pr-elo-val" style={{ color: tier.color }}>
                              {r.eloBefore} → <b>{r.eloAfter}</b>
                            </span>
                            <span
                              className={
                                'pr-elo-delta ' + (r.delta >= 0 ? 'pos' : 'neg')
                              }
                            >
                              {r.delta >= 0 ? `+${r.delta}` : r.delta}
                            </span>
                            {r.promoted && (
                              <span className="pr-elo-promo">
                                <Sparkles size={11} /> {t('rankUp')}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
            {host && !champ && (
              <button className="pr-gold" onClick={next}>
                {t('next')} →
              </button>
            )}
            {host && <button onClick={lobby}>{t('again')}</button>}
          </div>
        ) : (
          !s.allInRunout && <ActionBar key={s.hand} s={s} i={i} act={act} />
        )}
        <div className="pr-emotes">
          {['👏', '🕶️', '🔥', '😅', '🥂'].map((v) => (
            <button key={v} onClick={() => react(v)}>
              {v}
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
