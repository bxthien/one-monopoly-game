import React, { useEffect, useRef } from 'react';
import type { Player } from '@one-monopoly/shared';
import { QUICK_CHAT_PRESETS, type QuickChatEvent, type ReactionEvent } from '../hooks/useSocket.js';
import { TOKEN_CONFIG } from './TokenBadge.js';
import { soundEngine } from '../utils/soundEngine.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName } from '../i18n/helpers.js';
import './board-reactions.css';

interface Props {
  reactions: ReactionEvent[];
  quickChats?: QuickChatEvent[];
  players: Player[];
  myPlayerId: string | null;
}

const SPARK_VECTORS: ReadonlyArray<{ dx: number; dy: number; alt?: boolean }> = [
  { dx: 74, dy: -16 },
  { dx: 52, dy: -62, alt: true },
  { dx: 0, dy: -82 },
  { dx: -52, dy: -62, alt: true },
  { dx: -74, dy: -16 },
  { dx: -54, dy: 44, alt: true },
  { dx: 0, dy: 64 },
  { dx: 54, dy: 44, alt: true },
];

export const BoardReactionOverlay: React.FC<Props> = ({ reactions, quickChats = [], players, myPlayerId }) => {
  const { lang } = useI18n();
  const seenIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    let hasNew = false;
    for (const reaction of reactions) {
      if (!seenIdsRef.current.has(reaction.id)) {
        seenIdsRef.current.add(reaction.id);
        hasNew = true;
      }
    }
    for (const chat of quickChats) {
      if (!seenIdsRef.current.has(chat.id)) {
        seenIdsRef.current.add(chat.id);
        hasNew = true;
      }
    }
    if (seenIdsRef.current.size > 40) {
      const activeIds = new Set([...reactions.map(r => r.id), ...quickChats.map(c => c.id)]);
      seenIdsRef.current = activeIds;
    }
    if (hasNew) {
      soundEngine.playReactionPop();
    }
  }, [reactions, quickChats]);

  if (!reactions.length && !quickChats.length) return null;

  return (
    <div className="board-reaction-layer" aria-hidden="true">
      {reactions.map((reaction) => {
        const sender = players.find(p => p.id === reaction.playerId);
        const color = sender ? (TOKEN_CONFIG[sender.token]?.color ?? '#E1007A') : '#E1007A';
        const senderName = sender?.name ?? 'Captain';
        // Deterministic pseudo-random scatter across BOTH left & right sides of the board
        const hash = Math.imul(reaction.id * 2654435761, 1597334677) >>> 0;
        const onRight = reaction.id % 2 === 0;
        const xOffset = (hash % 120) / 10; // 0% .. 12%
        const leftPct = onRight ? 78 + xOffset : 10 + xOffset;
        const topPct = 18 + (((hash >>> 8) % 58)); // 18% .. 75%
        const startX = onRight ? 70 + (hash % 50) : -(70 + (hash % 50));

        return (
          <div
            key={reaction.id}
            className="board-reaction-item"
            data-testid="board-reaction-drop"
            data-side={onRight ? 'right' : 'left'}
            style={
              {
                left: `${leftPct.toFixed(1)}%`,
                top: `${topPct}%`,
                '--rx-color': color,
                '--rx-start-x': `${startX}px`,
              } as React.CSSProperties
            }
          >
            <div className="board-reaction-ripple" />
            <div className="board-reaction-ripple board-reaction-ripple-2" />
            {SPARK_VECTORS.map((vec, i) => (
              <span
                key={i}
                className="board-reaction-spark"
                style={
                  {
                    '--dx': `${vec.dx}px`,
                    '--dy': `${vec.dy}px`,
                    '--spark-bg': vec.alt ? '#fde047' : color,
                  } as React.CSSProperties
                }
              />
            ))}
            <div className="board-reaction-arc">
              <span className="board-reaction-emoji">{reaction.emoji}</span>
              <span className="board-reaction-pill">{senderName}</span>
            </div>
          </div>
        );
      })}

      {quickChats.length > 0 && (
        <div className="board-quick-chat-stack">
          {quickChats.map((chat) => {
            const sender = players.find(p => p.id === chat.playerId);
            const color = sender ? (TOKEN_CONFIG[sender.token]?.color ?? '#E1007A') : '#E1007A';
            const senderName = sender?.name ?? 'Captain';
            const preset = QUICK_CHAT_PRESETS.find(p => p.id === chat.phraseId);
            if (!preset) return null;
            return (
              <div
                key={chat.id}
                data-testid="board-quick-chat-toast"
                className="board-quick-chat-bubble"
                style={{ '--rx-color': color } as React.CSSProperties}
              >
                <span className="board-quick-chat-sender">{localizeBotName(senderName, lang)}</span>
                <span className="board-quick-chat-text">{preset[lang]}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
