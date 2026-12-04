import { useEffect, useState } from 'react';
import { STRIKE_FLIGHT_MS, type ChartStrike } from './shotPresentation.js';

/** Only the impact boundary needs to re-render the chart's buttons and revealed fleet. */
export function usePendingImpact(strike?: ChartStrike) {
  const [, refresh] = useState(0);
  const pending = !!strike && performance.now() < strike.startedAt + STRIKE_FLIGHT_MS;
  useEffect(() => {
    if (!strike || !pending) return;
    const delay = Math.max(0, Math.ceil(strike.startedAt + STRIKE_FLIGHT_MS - performance.now()));
    const timer = setTimeout(() => refresh((version) => version + 1), delay + 1);
    return () => clearTimeout(timer);
  }, [strike?.id, strike?.startedAt, pending]);
  return pending;
}
