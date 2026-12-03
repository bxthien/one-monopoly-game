import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { GameHub } from './components/GameHub.js';
import { GAME_REGISTRY } from './registry.js';
import { resolveAppRoute, type AppRoute } from './routes.js';

function readRoute(): AppRoute {
  return resolveAppRoute(window.location.pathname, window.location.search);
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>(() => readRoute());

  const navigate = useCallback((to: string, replace = false) => {
    if (replace) {
      window.history.replaceState(null, '', to);
    } else {
      window.history.pushState(null, '', to);
    }
    setRoute(readRoute());
  }, []);

  useEffect(() => {
    if (route.kind === 'redirect') {
      navigate(route.to, true);
    }
  }, [route, navigate]);

  useEffect(() => {
    const onPopState = () => setRoute(readRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (route.kind === 'game') {
    const entry = GAME_REGISTRY.find((g) => g.id === route.gameId);
    if (entry) {
      const GameComponent = entry.Component;
      return (
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm font-semibold">
              Loading {entry.title.en}...
            </div>
          }
        >
          <GameComponent onBackToHub={() => navigate('/')} />
        </Suspense>
      );
    }
  }

  return <GameHub onSelectGame={(path) => navigate(path)} />;
};
