import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Check } from 'lucide-react';
import type { BattleshipPhase } from '@one-games/battleship-shared';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import './FleetReadyBurst.css';

const burstDuration = 1400;

export function useFleetReadyBurst(
  roomId: string | undefined,
  playerId: string | null,
  isConnected: boolean,
  phase: BattleshipPhase | undefined,
  placementReady: boolean
) {
  const pending = useRef<symbol | null>(null);
  const [visible, setVisible] = useState(false);

  useLayoutEffect(() => {
    setVisible(false);
    return () => {
      pending.current = null;
    };
  }, [roomId, playerId, isConnected]);

  useLayoutEffect(() => {
    // A fresh placement starts a new round, even when the room and players stay the same.
    if (phase === 'BATTLE' || (phase === 'PLACEMENT' && placementReady)) return;
    pending.current = null;
    setVisible(false);
  }, [phase, placementReady]);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => setVisible(false), burstDuration);
    return () => window.clearTimeout(timer);
  }, [visible]);

  async function confirm<T extends { success?: boolean }>(submit: () => Promise<T>): Promise<T> {
    const attempt = Symbol();
    pending.current = attempt;
    try {
      const result = await submit();
      // Only the acknowledgement for this user's confirmation can launch the flare.
      // A ready flag alone can also come from the timer or a reconnect snapshot.
      if (pending.current === attempt && result?.success) setVisible(true);
      return result;
    } finally {
      if (pending.current === attempt) pending.current = null;
    }
  }

  return { visible, confirm };
}

const sparks = Array.from({ length: 20 }, (_, index) => ({
  angle: index * 18 + (index % 2 ? 6 : 0),
  reach: [0.7, 0.98, 0.57, 0.83, 1][index % 5],
  delay: 190 + (index % 4) * 19,
}));

interface FleetReadyBurstProps {
  dock: RefObject<HTMLDivElement>;
  phase: BattleshipPhase | undefined;
}

export function FleetReadyBurst({ dock, phase }: FleetReadyBurstProps) {
  const { pick } = useBattleshipText();
  const [bounds, setBounds] = useState<DOMRect | null>(null);

  useLayoutEffect(() => {
    const root = dock.current;
    const stage = root?.querySelector<HTMLElement>('.naval-chart-stage');
    if (!root || !stage) return;

    const align = () => setBounds(stage.getBoundingClientRect());

    align();
    const observer = new ResizeObserver(align);
    observer.observe(stage);
    observer.observe(root);
    window.addEventListener('resize', align);
    window.addEventListener('scroll', align, { capture: true, passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', align);
      window.removeEventListener('scroll', align, true);
    };
  }, [dock, phase]);

  if (!bounds) return null;

  return (
    <div
      className="fleet-ready-burst"
      data-testid="fleet-ready-burst"
      style={{ top: bounds.top, left: bounds.left, width: bounds.width, height: bounds.height }}
    >
      <div className="fleet-ready-art" aria-hidden="true">
        <span className="fleet-ready-halo" />
        <span className="fleet-ready-ring" />
        <span className="fleet-ready-ring fleet-ready-ring--inner" />
        <span className="fleet-ready-trail" />
        {sparks.map(({ angle, reach, delay }) => (
          <span
            key={angle}
            className="fleet-ready-spark"
            style={
              { '--spark-angle': `${angle}deg`, '--spark-reach': reach, '--spark-delay': `${delay}ms` } as CSSProperties
            }
          />
        ))}
      </div>
      <span className="fleet-ready-label" role="status">
        <Check size={15} aria-hidden />
        {pick({ en: 'Fleet deployed', vi: 'Hạm đội đã triển khai', ko: '함대 배치 완료', zh: '舰队部署完毕' })}
      </span>
    </div>
  );
}
