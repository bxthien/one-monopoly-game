import { useCallback, useEffect, useState } from 'react';
import { loadVesselRenderer, VESSEL_CONTEXT_LOST } from '../../components/TokenModel.js';

const preferenceKey = 'one.monopoly.boardView';

export function useMonopolyView() {
  const [preference, setPreference] = useState<'2d' | '3d'>(() => {
    try {
      return localStorage.getItem(preferenceKey) === '2d' ? '2d' : '3d';
    } catch {
      return '3d';
    }
  });
  const [available, setAvailable] = useState(() =>
    Boolean(window.WebGL2RenderingContext && window.CSS?.supports('transform-style', 'preserve-3d'))
  );

  useEffect(() => {
    if (!available || preference === '2d') return;
    let live = true;
    const onLoss = () => { if (live) setAvailable(false); };
    window.addEventListener(VESSEL_CONTEXT_LOST, onLoss);
    void loadVesselRenderer().then((ready) => { if (!ready) onLoss(); });
    return () => {
      live = false;
      window.removeEventListener(VESSEL_CONTEXT_LOST, onLoss);
    };
  }, [available, preference]);

  const setIs3D = useCallback((enabled: boolean) => {
    if (enabled && !available) return;
    const next = enabled ? '3d' : '2d';
    setPreference(next);
    try {
      localStorage.setItem(preferenceKey, next);
    } catch {
      // Keep the selected view for this match if browser storage is unavailable.
    }
  }, [available]);

  return { is3D: available && preference === '3d', setIs3D, available };
}
