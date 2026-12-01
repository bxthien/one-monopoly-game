import React, { useEffect, useRef } from 'react';
import type { Player } from '@one-monopoly/shared';
import type { ReactionEvent } from '../hooks/useSocket.js';
import { TOKEN_CONFIG } from './TokenBadge.js';
import { soundEngine } from '../utils/soundEngine.js';
import './board-reactions.css';

interface Props {
  reactions: ReactionEvent[];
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

export const BoardReactionOverlay: React.FC<Props> = ({ reactions, players, myPlayerId }) => {
  const seenIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    let hasNew = false;
    for (const reaction of reactions) {
      if (!seenIdsRef.current.has(reaction.id)) {
        seenIdsRef.current.add(reaction.id);
        hasNew = true;
      }
    }
    if (seenIdsRef.current.size > 40) {
      const activeIds = new Set(reactions.map(r => r.id));
      seenIdsRef.current = activeIds;
    }
    if (hasNew) {
      soundEngine.playReactionPop();
    }
  }, [reactions]);

  if (!reactions.length) return null;

  const count = reactions.length;

  return (
    <div className="board-reaction-layer" aria-hidden="true">
      {reactions.map((reaction, index) => {
        const sender = players.find(p => p.id === reaction.playerId);
        const color = sender ? (TOKEN_CONFIG[sender.token]?.color ?? '#E1007A') : '#E1007A';
        const senderName = sender?.name ?? 'Captain';
        const isMine = reaction.playerId === myPlayerId;
        // Spread horizontally only if multiple players react simultaneously
        const spreadOffset = count > 1 ? (index - (count - 1) / 2) * 84 : 0;
        // Local player's reaction arcs from the right-bottom reaction bar; others arc from left-bottom
        const startX = isMine ? 130 : -110;

        return (
          <div
            key={reaction.id}
            className="board-reaction-item"
            data-testid="board-reaction-drop"
            style={
              {
                '--rx-color': color,
                '--rx-offset-x': `${spreadOffset}px`,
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
    </div>
  );
};
