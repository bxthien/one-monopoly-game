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
import { Crown, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { ChipStack, SeatChips } from './ChipStack.js';
import { ActionBar } from './ActionBar.js';
import {
  POKER_EMOTES,
  POKER_THROWS,
  type PokerChatMessage,
  type PokerReactionBurst,
  type PokerThrowEvent,
  type PokerThrowItem,
  type RoomMemberView,
} from './usePokerRoom.js';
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
  finish,
  lobby,
  host,
  react,
  reactions,
  messages,
  sendChat,
  throws,
  throwItem,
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
  finish?: () => void;
  lobby: () => void;
  host: boolean;
  react: (t: string) => void;
  reactions: PokerReactionBurst[];
  messages: PokerChatMessage[];
  sendChat: (text: string) => void;
  throws: PokerThrowEvent[];
  throwItem: (to: number, item: PokerThrowItem) => void;
  members?: RoomMemberView[];
  ranked?: boolean;
  eloSummary?: EloResultEntry[] | null;
}) {
  const { t, handName, quickChats } = useWords(),
    [now, setNow] = useState(Date.now),
    [chatOpen, setChatOpen] = useState(false),
    [throwTarget, setThrowTarget] = useState<number | null>(null),
    [draft, setDraft] = useState(''),
    chatInputRef = useRef<HTMLInputElement>(null),
    playedThrows = useRef(new Set<string>()),
    finished = s.phase === 'showdown',
    champ =
      finished &&
      !s.options.rebuy &&
      s.seats.filter((p) => p.chips).length === 1,
    hero = s.seats[i],
    champion = champ ? s.seats.find((p) => p.chips > 0) : null;
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (throwTarget === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setThrowTarget(null);
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.pr-throw-menu, .pr-seat.targetable')) return;
      setThrowTarget(null);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [throwTarget]);
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (const ev of throws) {
      if (playedThrows.current.has(ev.id)) continue;
      playedThrows.current.add(ev.id);
      const meta = POKER_THROWS.find((x) => x.id === ev.item);
      sound('throw');
      if (meta) {
        timers.push(setTimeout(() => sound(meta.sound), 480));
      }
    }
    if (playedThrows.current.size > 60) {
      const keep = new Set(throws.map((e) => e.id));
      playedThrows.current = keep;
    }
    return () => timers.forEach(clearTimeout);
  }, [throws]);
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement | null)?.matches('input,select,textarea')
      )
        return;
      if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        setChatOpen(true);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);
  useEffect(() => {
    if (!chatOpen) return;
    requestAnimationFrame(() => chatInputRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChatOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.pr-say-popover, .pr-chat-toggle')) return;
      setChatOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [chatOpen]);
  function handleChatSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    sendChat(draft);
    setDraft('');
    setChatOpen(false);
  }
  function handleQuickSend(phrase: string) {
    sendChat(phrase);
    setChatOpen(false);
  }
  const speechBySeat = useMemo(() => {
    const map = new Map<number, PokerChatMessage>();
    for (let k = messages.length - 1; k >= 0; k--) {
      const m = messages[k];
      if (now - m.at >= 6000) break;
      if (!map.has(m.seat)) map.set(m.seat, m);
    }
    return map;
  }, [messages, now]);
  const activeThrows = throws.filter((ev) => now - ev.at < 1350);
  const hitSeats = new Set(
    activeThrows
      .filter((ev) => now - ev.at >= 470 && now - ev.at < 900)
      .map((ev) => ev.to),
  );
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
  const frontSlots = [
    [50, 70.5],
    [25.5, 62],
    [28.5, 31],
    [50, 23.5],
    [71.5, 31],
    [74.5, 62],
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
  const activeSeat = !finished && !s.allInRunout ? s.seats[s.actor] : null;
  const winnersText = finished
    ? s.seats
        .filter((_, j) => s.payouts[j] > 0)
        .map((p) => p.name)
        .join(' & ')
    : '';
  return (
    <>
      <div className="pr-tablehead">
        <span className="pr-head-meta">
          {t('hand')} <b>{String(s.hand).padStart(2, '0')}</b>
          {ranked && <em className="pr-ranked-tag">★ {t('ranked')}</em>}
        </span>
        <div className="pr-head-center">
          <strong className="pr-street-tag">
            {t(s.phase === 'turn' ? 'turnStreet' : s.phase)}
          </strong>
          {activeSeat ? (
            <div
              className={'pr-turn-pill ' + (s.actor === i ? 'is-hero' : '')}
              data-testid="poker-turn-banner"
            >
              <i className="pr-turn-dot" aria-hidden />
              {s.actor === i ? (
                <b>{t('turn')}</b>
              ) : (
                <>
                  <span>{t('turnOf')}</span>
                  <b>{activeSeat.name}</b>
                </>
              )}
              {deadline > 0 && <em>{remaining}s</em>}
            </div>
          ) : s.allInRunout ? (
            <div className="pr-turn-pill is-hero" data-testid="poker-turn-banner">
              <b>⚡ {t('run')}</b>
            </div>
          ) : (
            <div className="pr-turn-pill is-win" data-testid="poker-turn-banner">
              <b>
                {champ
                  ? `${t('champ')} · ${champion?.name ?? ''}`
                  : `${winnersText} · ${t('won')}`}
              </b>
            </div>
          )}
        </div>
        <span className="pr-head-meta">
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
        {s.seats.map((_, j) => {
          const isD = j === s.dealer;
          const isSB = j === s.sb;
          const isBB = j === s.bb;
          if (!isD && !isSB && !isBB) return null;
          const slotIdx =
            layouts[s.seats.length][
              (j - i + s.seats.length) % s.seats.length
            ];
          const [fx, fy] = frontSlots[slotIdx];
          return (
            <div
              key={`marker-${j}`}
              className="pr-felt-markers"
              style={{ left: `${fx}%`, top: `${fy}%` }}
            >
              {isD && (
                <span className="pr-puck pr-puck-d" title="Dealer">
                  D
                </span>
              )}
              {isSB && (
                <span className="pr-puck pr-puck-sb" title="Small Blind">
                  SB
                </span>
              )}
              {isBB && (
                <span
                  className="pr-puck pr-puck-bb"
                  data-testid="poker-big-blind-marker"
                >
                  BIG BLIND
                </span>
              )}
            </div>
          );
        })}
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
        {activeThrows.map((ev) => {
          const fromSlot =
            layouts[s.seats.length][
              (ev.from - i + s.seats.length) % s.seats.length
            ];
          const toSlot =
            layouts[s.seats.length][
              (ev.to - i + s.seats.length) % s.seats.length
            ];
          const fromPos = slots[fromSlot];
          const toPos = slots[toSlot];
          const meta = POKER_THROWS.find((x) => x.id === ev.item);
          if (!fromPos || !toPos || !meta) return null;
          const age = now - ev.at;
          const angle =
            Math.atan2(toPos[1] - fromPos[1], toPos[0] - fromPos[0]) *
              (180 / Math.PI) +
            (ev.item === 'bow' ? 45 : 0);
          return (
            <React.Fragment key={ev.id}>
              {age < 560 && (
                <span
                  aria-hidden
                  className={
                    'pr-projectile ' +
                    (meta.spin ? 'spin ' : '') +
                    'pr-proj-' +
                    ev.item
                  }
                  data-testid={`poker-projectile-${ev.item}`}
                  style={
                    {
                      '--fx': fromPos[0] + '%',
                      '--fy': fromPos[1] + '%',
                      '--tx': toPos[0] + '%',
                      '--ty': toPos[1] + '%',
                      '--rot': angle + 'deg',
                    } as React.CSSProperties
                  }
                >
                  <i>{meta.emoji}</i>
                </span>
              )}
              {age >= 470 && (
                <span
                  aria-hidden
                  className={'pr-impact pr-impact-' + ev.item}
                  data-testid={`poker-impact-${ev.to}`}
                  style={{ left: toPos[0] + '%', top: toPos[1] + '%' }}
                >
                  <b>{meta.impact}</b>
                  <em>{meta.emoji}</em>
                </span>
              )}
            </React.Fragment>
          );
        })}
        {s.seats.map((p, j) => {
          const slotIdx =
              layouts[s.seats.length][
                (j - i + s.seats.length) % s.seats.length
              ],
            pos = slots[slotIdx],
            active = j === s.actor,
            win = finished && s.payouts[j] > 0,
            odd = odds[contenders.indexOf(p)],
            isTargetable = j !== i,
            isMenuOpen = throwTarget === j,
            speechSide =
              slotIdx === 1 || slotIdx === 2 || slotIdx === 3
                ? 'right'
                : 'left',
            menuSide =
              slotIdx === 4 || slotIdx === 5
                ? 'left'
                : slotIdx === 3
                  ? 'below'
                  : 'right';
          return (
            <div
              key={j}
              className={
                'pr-seat ' +
                (active ? 'active ' : '') +
                (p.folded ? 'folded ' : '') +
                (j === i ? 'hero ' : '') +
                (isTargetable ? 'targetable ' : '') +
                (isMenuOpen ? 'menu-open ' : '') +
                (hitSeats.has(j) ? 'hit ' : '') +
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
              <div
                className="pr-plaque"
                role={isTargetable ? 'button' : undefined}
                tabIndex={isTargetable ? 0 : undefined}
                title={isTargetable ? t('throwHint') : undefined}
                data-testid={`poker-seat-${j}`}
                onClick={
                  isTargetable
                    ? () => setThrowTarget((cur) => (cur === j ? null : j))
                    : undefined
                }
                onKeyDown={
                  isTargetable
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setThrowTarget((cur) => (cur === j ? null : j));
                        }
                      }
                    : undefined
                }
              >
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
              {reactions
                .filter((r) => r.seat === j && now - r.at < 2200)
                .map((r) => (
                  <strong
                    key={r.id}
                    className="pr-reaction"
                    style={
                      {
                        '--rx': `${r.dx}px`,
                        '--rr': `${r.rot}deg`,
                      } as React.CSSProperties
                    }
                  >
                    {r.text}
                  </strong>
                ))}
              {speechBySeat.get(j) && (
                <div
                  key={speechBySeat.get(j)!.id}
                  className={'pr-speech pr-speech-' + speechSide}
                  data-testid={`poker-speech-${j}`}
                >
                  {speechBySeat.get(j)!.text}
                </div>
              )}
              {isMenuOpen && (
                <div
                  className={'pr-throw-menu pr-throw-' + menuSide}
                  data-testid="poker-throw-menu"
                  onClick={(e) => e.stopPropagation()}
                >
                  {POKER_THROWS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      title={t(item.labelKey)}
                      aria-label={t(item.labelKey)}
                      data-testid={`poker-throw-btn-${item.id}`}
                      onClick={() => throwItem(j, item.id)}
                    >
                      {item.emoji}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="pr-throw-close"
                    aria-label={t('close')}
                    onClick={() => setThrowTarget(null)}
                  >
                    <X size={12} />
                  </button>
                </div>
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
              </div>
            )}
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
            {host && !champ && !eloSummary && (
              <button className="pr-gold" onClick={next}>
                {t('next')} →
              </button>
            )}
            {host && ranked && !champ && !eloSummary && finish && (
              <button
                type="button"
                disabled={s.hand < 3}
                title={s.hand < 3 ? t('finishHint') : t('finishSettle')}
                data-testid="poker-finish-settle-btn"
                onClick={finish}
              >
                ★ {t('finishSettle')} {s.hand < 3 ? `(${s.hand}/3)` : ''}
              </button>
            )}
            {host && <button onClick={lobby}>{t('again')}</button>}
          </div>
        ) : (
          !s.allInRunout && <ActionBar key={s.hand} s={s} i={i} act={act} />
        )}
        <div className="pr-emotes">
          {POKER_EMOTES.map((v) => (
            <button
              key={v}
              type="button"
              className="pr-emote-btn"
              onClick={() => react(v)}
            >
              {v}
            </button>
          ))}
          <button
            type="button"
            className={'pr-chat-toggle ' + (chatOpen ? 'open' : '')}
            data-testid="poker-chat-toggle"
            title={`${t('chat')} (T)`}
            onClick={() => setChatOpen((o) => !o)}
          >
            <MessageCircle size={14} />
            <span>{t('chat')}</span>
            <kbd>T</kbd>
          </button>
        </div>
        {chatOpen && (
          <div
            className="pr-say-popover"
            aria-label={t('chat')}
            data-testid="poker-say-popover"
          >
            <div className="pr-chat-chips">
              {quickChats.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => handleQuickSend(phrase)}
                >
                  {phrase}
                </button>
              ))}
            </div>
            <form className="pr-chat-form" onSubmit={handleChatSubmit}>
              <input
                ref={chatInputRef}
                type="text"
                maxLength={120}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t('chatPlaceholder')}
                data-testid="poker-chat-input"
              />
              <button
                type="submit"
                className="pr-gold"
                disabled={!draft.trim()}
                aria-label={t('send')}
                data-testid="poker-chat-send"
              >
                <Send size={13} />
              </button>
            </form>
          </div>
        )}
      </section>
    </>
  );
}
