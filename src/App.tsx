import React, { Suspense, useEffect, useState } from 'react';
import { AiToolsHub, type UiLang } from './components/AiToolsHub';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './components/HomePage';
import { RecipientViewerPage } from './components/RecipientViewerPage';
import { SimulationViewerPage } from './components/SimulationViewerPage';

const AdminPortal = React.lazy(() => import('./components/AdminPortal'));

type RouteState =
  | { kind: 'home' }
  | { kind: 'admin' }
  | { kind: 'ai-tools' }
  | { kind: 'share'; token: string }
  | { kind: 'simulation'; simId: string };

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function parseLocation(): RouteState {
  const path = window.location.pathname || '/';
  if (path.startsWith('/v/')) {
    const token = safeDecode(path.slice('/v/'.length).split('/')[0] || '').trim();
    if (token) return { kind: 'share', token };
  }
  if (path.startsWith('/share/')) {
    const token = safeDecode(path.slice('/share/'.length).split('/')[0] || '').trim();
    if (token) return { kind: 'share', token };
  }
  if (path.startsWith('/simulation/')) {
    const simId = safeDecode(path.slice('/simulation/'.length).split('/')[0] || '').trim();
    if (simId) return { kind: 'simulation', simId };
  }

  const hash = window.location.hash || '';
  if (hash.startsWith('#/v/')) {
    const token = safeDecode(hash.slice('#/v/'.length).split('/')[0] || '').trim();
    if (token) return { kind: 'share', token };
  }
  if (hash.startsWith('#/share/')) {
    const token = safeDecode(hash.slice('#/share/'.length).split('/')[0] || '').trim();
    if (token) return { kind: 'share', token };
  }
  if (hash.startsWith('#/simulation/')) {
    const simId = safeDecode(hash.slice('#/simulation/'.length).split('/')[0] || '').trim();
    if (simId) return { kind: 'simulation', simId };
  }

  const params = new URLSearchParams(window.location.search);
  const queryToken = params.get('share') || params.get('v');
  if (queryToken) {
    return { kind: 'share', token: queryToken.trim() };
  }
  const querySim = params.get('simulation');
  if (querySim) {
    return { kind: 'simulation', simId: querySim.trim() };
  }

  if (path === '/ai-tools' || path.startsWith('/ai-tools/')) {
    return { kind: 'ai-tools' };
  }
  if (path === '/admin' || path.startsWith('/admin/')) {
    return { kind: 'admin' };
  }
  return { kind: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseLocation());
  const [lang, setLang] = useState<UiLang>(() => {
    try {
      const saved = window.localStorage.getItem('ax_ui_lang');
      return saved === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });

  const toggleLang = () => {
    setLang((prev) => {
      const next: UiLang = prev === 'en' ? 'bn' : 'en';
      try {
        window.localStorage.setItem('ax_ui_lang', next);
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  useEffect(() => {
    const onPopState = () => setRoute(parseLocation());
    const onHashChange = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  const navigate = (path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(parseLocation());
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (route.kind === 'share') {
    return (
      <ErrorBoundary>
        <RecipientViewerPage token={route.token} />
      </ErrorBoundary>
    );
  }

  if (route.kind === 'simulation') {
    return (
      <ErrorBoundary>
        <SimulationViewerPage
          simId={route.simId}
          onExit={() => navigate('/')}
        />
      </ErrorBoundary>
    );
  }

  if (route.kind === 'ai-tools') {
    return (
      <ErrorBoundary>
        <AiToolsHub
          fullPage
          lang={lang}
          onToggleLang={toggleLang}
          onNavigateHome={() => navigate('/')}
          onNavigateAdmin={() => navigate('/admin')}
        />
      </ErrorBoundary>
    );
  }

  if (route.kind === 'admin') {
    return (
      <ErrorBoundary>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#07090b] text-zinc-300 flex items-center justify-center p-6 text-sm">
              Loading administrator console...
            </div>
          }
        >
          <AdminPortal
            lang={lang}
            onToggleLang={toggleLang}
            onBackHome={() => navigate('/')}
            onPreviewToken={(token) => navigate(`/v/${encodeURIComponent(token)}`)}
            onPreviewSimulation={(simId) => navigate(`/simulation/${encodeURIComponent(simId)}`)}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <HomePage
        isAuthenticated={false}
        lang={lang}
        onToggleLang={toggleLang}
        onNavigateAdmin={() => navigate('/admin')}
        onNavigateAiTools={() => navigate('/ai-tools')}
      />
    </ErrorBoundary>
  );
}
