import { useEffect, useState } from 'react';
import { strikeTiming, type ChartStrike } from './shotPresentation.js';

/** Only the impact boundary needs to re-render the chart's buttons and revealed fleet. */
export function usePendingImpact(strike?: ChartStrike) {
  const [, refresh] = useState(0);
  const impactAt = strike && strike.startedAt + strikeTiming(strike.style).impact;
  const pending = impactAt !== undefined && performance.now() < impactAt;
  useEffect(() => {
    if (impactAt === undefined || !pending) return;
    const delay = Math.max(0, Math.ceil(impactAt - performance.now()));
    const timer = setTimeout(() => refresh((version) => version + 1), delay + 1);
    return () => clearTimeout(timer);
  }, [impactAt, pending]);
  return pending;
}
