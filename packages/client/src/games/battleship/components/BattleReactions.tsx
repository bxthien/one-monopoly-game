import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Radio } from 'lucide-react';
import type { BattleshipReaction } from '../hooks/useBattleshipSocket.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import './battleReactions.css';

const signals = [
  ['⚓', { en: 'Anchor', vi: 'Mỏ neo', ko: '닻', zh: '船锚' }],
  ['🚢', { en: 'Ship', vi: 'Tàu', ko: '함선', zh: '轮船' }],
  ['💥', { en: 'Explosion', vi: 'Vụ nổ', ko: '폭발', zh: '爆炸' }],
  ['👏', { en: 'Applause', vi: 'Vỗ tay', ko: '박수', zh: '鼓掌' }],
  ['😂', { en: 'Laugh', vi: 'Cười', ko: '웃음', zh: '大笑' }],
  ['🔥', { en: 'Fire', vi: 'Lửa', ko: '불꽃', zh: '火焰' }],
] as const;

interface BattleReactionsProps {
  reactions: BattleshipReaction[];
  myPlayerId: string;
  myName: string;
  opponentName: string;
  onSendReaction: (emoji: string) => Promise<void>;
  boardRef: React.RefObject<HTMLDivElement>;
}

interface FlightProps {
  reaction: BattleshipReaction;
  name: string;
  own: boolean;
  boardRef: BattleReactionsProps['boardRef'];
  buttons: React.RefObject<Map<string, HTMLButtonElement>>;
  onDone: (id: number) => void;
}

const MAX_FLIGHTS = 4;
const FLIGHT_DURATION = 1900;

function ReactionFlight({ reaction, name, own, boardRef, buttons, onDone }: FlightProps) {
  const flight = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = flight.current;
    const board = boardRef.current;
    const button = buttons.current?.get(reaction.emoji);
    if (!element || !board || !button) return;
    const place = () => {
      const start = button.getBoundingClientRect();
      const rect = board.getBoundingClientRect();
      const sourceX = start.left + start.width / 2;
      const sourceY = start.top + start.height / 2;
      const visibleLeft = Math.max(0, rect.left);
      const visibleRight = Math.min(window.innerWidth, rect.right);
      const visibleTop = Math.max(0, rect.top);
      const visibleBottom = Math.min(start.top - 14, rect.bottom);
      const boardVisible = visibleRight > visibleLeft && visibleBottom - visibleTop >= 68;
      // Alternate landing spots inside the visible portion of the chart. Incoming
      // signals stay readable above the dock if its owner scrolled below the chart.
      const lane = (reaction.id % 3) - 1;
      const targetX = boardVisible
        ? visibleLeft + (visibleRight - visibleLeft) * ((own ? .39 : .62) + lane * .065)
        : window.innerWidth / 2;
      const targetY = boardVisible
        ? visibleTop + (visibleBottom - visibleTop) * (.48 + lane * .06)
        : start.top - 64;
      const dx = sourceX - targetX;
      const dy = sourceY - targetY;
      const arc = Math.min(72, Math.max(16, Math.hypot(dx, dy) * .14));
      element.style.left = `${targetX}px`;
      element.style.top = `${targetY}px`;
      element.style.setProperty('--signal-from-x', `${dx}px`);
      element.style.setProperty('--signal-from-y', `${dy}px`);
      element.style.setProperty('--signal-mid-x', `${dx * .49 + (own ? -arc : arc) * .4}px`);
      element.style.setProperty('--signal-mid-y', `${dy * .34 - arc}px`);
      element.style.setProperty('--signal-apex-x', `${dx * .14}px`);
      element.style.setProperty('--signal-apex-y', `${-arc * .58}px`);
    };
    place();
    // Fixed-screen flight coordinates follow the board if the user scrolls or
    // rotates their device mid-flight. The animation never captures board input.
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [boardRef, buttons, reaction.id, reaction.emoji, own]);

  useEffect(() => {
    const timer = window.setTimeout(() => onDone(reaction.id), FLIGHT_DURATION);
    return () => window.clearTimeout(timer);
  }, [reaction.id, onDone]);

  return (
    <div ref={flight} className={`battle-signal-flight ${own ? '' : 'battle-signal-flight--incoming'}`} aria-hidden="true">
      <div className="battle-signal-trajectory" data-testid="bs-reaction-flight"
        data-sender-id={reaction.playerId} data-emoji={reaction.emoji} data-reaction-id={reaction.id}>
        <span className="battle-signal-token">{reaction.emoji}</span>
        <span className="battle-signal-sender" data-reaction-sender>{name}</span>
      </div>
    </div>
  );
}

export function BattleReactions({
  reactions, myPlayerId, myName, opponentName, onSendReaction, boardRef,
}: BattleReactionsProps) {
  const { pick } = useBattleshipText();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const dock = useRef<HTMLDivElement>(null);
  const newest = useRef(0);
  const [flights, setFlights] = useState<BattleshipReaction[]>([]);
  const [sendError, setSendError] = useState(false);

  useLayoutEffect(() => {
    const element = dock.current;
    const rail = boardRef.current?.closest('.naval-battle-layout')?.querySelector<HTMLElement>('.naval-rail');
    if (!element || !rail) return;
    // The dock is portalled to the viewport. Follow the actual grid column rather
    // than recalculate its responsive tracks, page margins and scrollbar width.
    const align = () => {
      const { left, width } = rail.getBoundingClientRect();
      element.style.setProperty('--signal-rail-left', `${left}px`);
      element.style.setProperty('--signal-rail-width', `${width}px`);
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(rail);
    window.addEventListener('resize', align);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', align);
    };
  }, [boardRef]);

  useEffect(() => {
    // The room broadcasts accepted sends to both seats, including the sender.
    // Use that broadcast as the single trigger. Hook IDs increase monotonically
    // on each client, including multiple consecutive sends of the same emoji.
    const fresh = reactions.filter(reaction => reaction.id > newest.current);
    if (!fresh.length) return;
    newest.current = fresh[fresh.length - 1].id;
    setFlights(current => [...current, ...fresh].slice(-MAX_FLIGHTS));
  }, [reactions]);

  const done = useCallback((id: number) => {
    setFlights(current => current.filter(reaction => reaction.id !== id));
  }, []);

  function send(emoji: string) {
    const board = boardRef.current;
    const button = buttons.current.get(emoji);
    if (board && button) {
      const rect = board.getBoundingClientRect();
      if (Math.min(rect.bottom, button.getBoundingClientRect().top) - Math.max(rect.top, 0) < 68) {
        board.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    }
    setSendError(false);
    void onSendReaction(emoji).catch(() => setSendError(true));
  }

  const label = pick({ en: 'Signals', vi: 'Tín hiệu', ko: '신호', zh: '信号' });
  return (
    <>
      <div className="battle-signal-spacer" aria-hidden="true" />
      {createPortal(<>
        <div className="battle-signal-layer">
          {flights.map(reaction => (
            <ReactionFlight key={reaction.id} reaction={reaction}
              own={reaction.playerId === myPlayerId} name={reaction.playerId === myPlayerId ? myName : opponentName}
              boardRef={boardRef} buttons={buttons} onDone={done} />
          ))}
        </div>
        <div ref={dock} className="battle-signal-dock" data-testid="bs-reaction-dock" role="group" aria-label={label}>
          <span className="battle-signal-title" aria-hidden="true"><Radio size={17} /><span>{label}</span></span>
          {signals.map(([emoji, name]) => (
            <button key={emoji} type="button" title={pick(name)} aria-label={pick(name)} data-emoji={emoji}
              ref={button => { if (button) buttons.current.set(emoji, button); else buttons.current.delete(emoji); }}
              onClick={() => send(emoji)}>
              <span aria-hidden="true">{emoji}</span>
            </button>
          ))}
        </div>
        <div className="battle-signal-live" role="log" aria-live="polite" aria-relevant="additions" aria-label={label}>
          {flights.map(reaction => {
            const signal = signals.find(([emoji]) => emoji === reaction.emoji);
            return <p key={reaction.id}>{reaction.playerId === myPlayerId ? myName : opponentName} · {signal ? pick(signal[1]) : reaction.emoji}</p>;
          })}
          {sendError && <p>{pick({ en: 'Signal could not be sent.', vi: 'Không gửi được tín hiệu.', ko: '신호를 보내지 못했습니다.', zh: '信号发送失败。' })}</p>}
        </div>
      </>, document.body)}
    </>
  );
}
