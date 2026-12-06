import React, { useEffect, useState } from 'react';
import { Activity, BarChart3, BookOpen, ExternalLink, Grid3X3, Play } from 'lucide-react';
import { LeaderboardPayload } from './types';
import { LeaderboardView } from './components/LeaderboardView';
import { TradeReplayView } from './components/TradeReplayView';
import { RegimeMatrixView } from './components/RegimeMatrixView';
import { MethodologyView } from './components/MethodologyView';

type ActiveTab = 'leaderboard' | 'replay' | 'matrix' | 'methodology';

const ROUTE_META: Record<
  ActiveTab,
  { path: string; title: string; description: string }
> = {
  leaderboard: {
    path: '/',
    title: 'ScalpBench — Intraday Scalping & Calibration Benchmark for Decision Models',
    description:
      'Open-source empirical benchmark evaluating System One Decision Models (Gemini Decision 1, TypeSafe Jev 1.14, GPT-6 Luna Decisions, Liquid d1.3, Microsoft Decision 1.1, Cloudflare Clef) on sequential 1-minute scalping across Gold, Silver, Bitcoin, and Nasdaq-100.',
  },
  replay: {
    path: '/replay',
    title: '1-Minute Trade Replay Workbench | ScalpBench',
    description:
      'Step bar-by-bar through normalized and mirror-inverted 1-minute candlesticks comparing System One Decision Models head-to-head on probabilities, entries, exits, and net PnL.',
  },
  matrix: {
    path: '/matrix',
    title: 'Cross-Market & Regime Performance Matrix | ScalpBench',
    description:
      'Compare Decision Models and quantitative baselines across Gold (XAUUSD), Silver (XAGUSD), Bitcoin (BTCUSDT), and Nasdaq-100 (NAS100) over Trend Breakout, Mean Reversion, and Volatility Spike regimes.',
  },
  methodology: {
    path: '/methodology',
    title: 'Methodology, Anti-Leakage Protocol & CLI | ScalpBench',
    description:
      'Technical specification of ScalpBench v1.0: single-pass System One primitives (choice, score, noul), affine P0=1000 normalization, multiplicative mirror twins, ECN spread friction, and reproducible CLI.',
  },
};

function parseRouteFromLocation(): {
  tab: ActiveTab;
  model?: string;
  episode?: string;
} {
  // Upgrade legacy #hash links cleanly if visited
  const rawHash = window.location.hash.replace('#', '').trim();
  if (rawHash === 'replay' || rawHash === 'matrix' || rawHash === 'methodology') {
    window.history.replaceState(null, '', `/${rawHash}`);
    return { tab: rawHash };
  }

  const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const model = params.get('model') || undefined;
  const episode = params.get('episode') || undefined;

  if (cleanPath === '/replay') return { tab: 'replay', model, episode };
  if (cleanPath === '/matrix') return { tab: 'matrix' };
  if (cleanPath === '/methodology') return { tab: 'methodology' };
  return { tab: 'leaderboard' };
}

export const App: React.FC = () => {
  const initialRoute = parseRouteFromLocation();
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialRoute.tab);
  const [selectedContenderId, setSelectedContenderId] = useState<string>('');
  const [replayTargetModel, setReplayTargetModel] = useState<string | undefined>(
    initialRoute.model
  );
  const [replayTargetEpisode, setReplayTargetEpisode] = useState<string | undefined>(
    initialRoute.episode
  );

  useEffect(() => {
    fetch('/data/leaderboard.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((payload: LeaderboardPayload) => {
        setData(payload);
        if (payload.contenders.length > 0) {
          const firstDecision =
            payload.contenders.find((c) => c.family === 'decision_model') || payload.contenders[0];
          setSelectedContenderId(firstDecision.id);
        }
      })
      .catch((err) => {
        setError(`Failed to load benchmark leaderboard artifact: ${String(err)}`);
      });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromLocation();
      setActiveTab(parsed.tab);
      if (parsed.model) setReplayTargetModel(parsed.model);
      if (parsed.episode) setReplayTargetEpisode(parsed.episode);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Synchronize document title, description, and canonical tag on route transitions
  useEffect(() => {
    const meta = ROUTE_META[activeTab];
    document.title = meta.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', meta.description);
    const canonEl = document.querySelector('link[rel="canonical"]');
    if (canonEl) {
      canonEl.setAttribute(
        'href',
        `https://scalpbench.org${meta.path === '/' ? '/' : meta.path}`
      );
    }
  }, [activeTab]);

  const navigateTo = (
    tab: ActiveTab,
    query?: { model?: string; episode?: string },
    e?: React.MouseEvent
  ) => {
    if (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
    }
    setActiveTab(tab);
    const base = ROUTE_META[tab].path;
    const sp = new URLSearchParams();
    if (tab === 'replay') {
      if (query?.model) sp.set('model', query.model);
      if (query?.episode) sp.set('episode', query.episode);
    }
    const qs = sp.toString();
    const targetUrl = qs ? `${base}?${qs}` : base;
    if (window.location.pathname + window.location.search !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
  };

  const handleJumpToReplay = (modelId: string, episodeId?: string) => {
    setReplayTargetModel(modelId);
    if (episodeId) {
      setReplayTargetEpisode(episodeId);
    }
    navigateTo('replay', { model: modelId, episode: episodeId || replayTargetEpisode });
  };

  return (
    <div>
      {/* Committed Prussian-Slate Top Command Bar */}
      <header className="command-shell">
        <div className="shell-inner">
          <div className="shell-top-row">
            <div className="brand-cluster">
              <a
                href="/"
                onClick={(e) => navigateTo('leaderboard', undefined, e)}
                aria-label="ScalpBench Home"
                style={{ display: 'inline-flex', textDecoration: 'none' }}
              >
                <svg
                  className="brand-mark"
                  viewBox="0 0 64 64"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    width="64"
                    height="64"
                    rx="14"
                    fill="#182732"
                    stroke="#334B5E"
                    strokeWidth="2"
                  />
                  <rect x="31.5" y="7" width="5" height="9" rx="2.3" fill="#18B77F" />
                  <path
                    d="M22 18.2C22 16.43 23.43 15 25.2 15H42.8C44.57 15 46 16.43 46 18.2V20.6Q34 26.0 22 32.6V18.2Z"
                    fill="#18B77F"
                  />
                  <path
                    d="M22 32.6Q34 26.0 46 20.6V22.1Q34 27.5 22 34.1V32.6Z"
                    fill="#6FF2C3"
                  />
                  <rect x="27.5" y="48" width="5" height="9" rx="2.3" fill="#E0523C" />
                  <path
                    d="M18 43.4Q30 36.6 42 31.2V45.8C42 47.57 40.57 49 38.8 49H21.2C19.43 49 18 47.57 18 45.8V43.4Z"
                    fill="#E0523C"
                  />
                  <path
                    d="M18 41.9Q30 35.1 42 29.7V31.2Q30 36.6 18 43.4V41.9Z"
                    fill="#FF8E7A"
                  />
                  <path
                    d="M6.5 46.2Q29.8 29.8 57.5 17.8Q33.2 34.4 6.5 46.2Z"
                    fill="#7CE7FF"
                    fillOpacity="0.5"
                  />
                  <path
                    d="M6.5 45.8Q29.8 29.4 57.5 17.8Q32.2 33.4 6.5 45.8Z"
                    fill="#FFFFFF"
                  />
                </svg>
              </a>

              <div className="brand-title-wrap">
                <h1>
                  <a
                    href="/"
                    onClick={(e) => navigateTo('leaderboard', undefined, e)}
                    style={{ color: 'inherit', textDecoration: 'none' }}
                  >
                    ScalpBench
                  </a>
                  <span className="version-stamp">v{data?.version || '1.0'}</span>
                </h1>
                <p className="brand-subtitle">
                  Sequential 1-Minute Intraday Scalping &amp; Calibration Benchmark for System One Decision Models
                </p>
              </div>
            </div>

            <div className="shell-actions">
              <a
                id="primary-replay-cta"
                href="/replay"
                className="btn-primary-action"
                style={{ textDecoration: 'none' }}
                onClick={(e) => navigateTo('replay', undefined, e)}
              >
                <Play size={14} strokeWidth={2.2} />
                Inspect Trade Replay
              </a>
              <a
                href="https://github.com/tideline-sh/scalping-benchmark"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-shell-ghost"
              >
                GitHub
                <ExternalLink size={13} strokeWidth={1.9} />
              </a>
            </div>
          </div>

          <div className="shell-bottom-row">
            <nav className="nav-tabs" aria-label="Benchmark workbench sections">
              <a
                href="/"
                aria-current={activeTab === 'leaderboard' ? 'page' : undefined}
                className="nav-tab"
                onClick={(e) => navigateTo('leaderboard', undefined, e)}
              >
                <BarChart3 size={15} strokeWidth={1.9} />
                Leaderboard &amp; Calibration
              </a>
              <a
                href="/replay"
                aria-current={activeTab === 'replay' ? 'page' : undefined}
                className="nav-tab"
                onClick={(e) => navigateTo('replay', undefined, e)}
              >
                <Activity size={15} strokeWidth={1.9} />
                1m Trade Replay
              </a>
              <a
                href="/matrix"
                aria-current={activeTab === 'matrix' ? 'page' : undefined}
                className="nav-tab"
                onClick={(e) => navigateTo('matrix', undefined, e)}
              >
                <Grid3X3 size={15} strokeWidth={1.9} />
                Regime &amp; Asset Matrix
              </a>
              <a
                href="/methodology"
                aria-current={activeTab === 'methodology' ? 'page' : undefined}
                className="nav-tab"
                onClick={(e) => navigateTo('methodology', undefined, e)}
              >
                <BookOpen size={15} strokeWidth={1.9} />
                Methodology &amp; CLI
              </a>
            </nav>

            <div className="spec-stub-row" aria-label="Benchmark protocol summary">
              <div className="spec-cell">
                <span className="spec-cell-label">Markets</span>
                <span className="spec-cell-val">XAU · XAG · BTC · NQ</span>
              </div>
              <div className="spec-cell">
                <span className="spec-cell-label">Suite</span>
                <span className="spec-cell-val">
                  {data ? `${data.protocol.total_episodes} Eps (12+12M)` : '24 Eps (12+12M)'}
                </span>
              </div>
              <div className="spec-cell">
                <span className="spec-cell-label">Calls / Model</span>
                <span className="spec-cell-val">
                  {data ? `${data.protocol.decisions_per_model} Closed-Loop` : '720 Closed-Loop'}
                </span>
              </div>
              <div className="spec-cell">
                <span className="spec-cell-label">Primitives</span>
                <span className="spec-cell-val">choice · score · noul</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Working Surface */}
      <main className="workbench-main">
        {error && (
          <div className="plate" style={{ padding: '24px', color: 'var(--alpha-neg)' }}>
            <strong>Data Load Error:</strong> {error}
          </div>
        )}

        {!data && !error && (
          <div className="plate" style={{ padding: '36px', textAlign: 'center', color: 'var(--ink-muted)' }}>
            Loading empirical benchmark records...
          </div>
        )}

        {data && activeTab === 'leaderboard' && (
          <LeaderboardView
            data={data}
            selectedId={selectedContenderId}
            onSelectContender={setSelectedContenderId}
            onJumpToReplay={handleJumpToReplay}
          />
        )}

        {data && activeTab === 'replay' && (
          <TradeReplayView
            leaderboard={data}
            initialModelA={replayTargetModel}
            initialEpisodeId={replayTargetEpisode}
          />
        )}

        {data && activeTab === 'matrix' && (
          <RegimeMatrixView data={data} onJumpToReplay={handleJumpToReplay} />
        )}

        {data && activeTab === 'methodology' && <MethodologyView data={data} />}
      </main>

      <footer className="site-footer">
        <div>
          <strong>ScalpBench v{data?.version || '1.0.0'}</strong> · Open-source empirical benchmark
          for System One Decision Models · MIT License ·{' '}
          <a
            href="https://github.com/tideline-sh/scalping-benchmark"
            target="_blank"
            rel="noopener noreferrer"
          >
            tideline-sh/scalping-benchmark
          </a>
        </div>
        <div>
          Seed: <span className="num">{data?.seed || 20261206}</span> · Updated:{' '}
          <span className="num">
            {data?.generated_at ? data.generated_at.slice(0, 10) : '2026-12-06'}
          </span>{' '}
          · Research benchmark only, not financial advice
        </div>
      </footer>
    </div>
  );
};
