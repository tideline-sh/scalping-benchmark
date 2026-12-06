import React, { useEffect, useState } from 'react';
import { Activity, BarChart3, BookOpen, ExternalLink, Grid3X3, Play } from 'lucide-react';
import { LeaderboardPayload } from './types';
import { LeaderboardView } from './components/LeaderboardView';
import { TradeReplayView } from './components/TradeReplayView';
import { RegimeMatrixView } from './components/RegimeMatrixView';
import { MethodologyView } from './components/MethodologyView';

type ActiveTab = 'leaderboard' | 'replay' | 'matrix' | 'methodology';

export const App: React.FC = () => {
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const hash = window.location.hash.replace('#', '');
    if (hash === 'replay' || hash === 'matrix' || hash === 'methodology') {
      return hash;
    }
    return 'leaderboard';
  });

  const [selectedContenderId, setSelectedContenderId] = useState<string>('');
  const [replayTargetModel, setReplayTargetModel] = useState<string | undefined>(undefined);
  const [replayTargetEpisode, setReplayTargetEpisode] = useState<string | undefined>(undefined);

  useEffect(() => {
    fetch('./data/leaderboard.json')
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

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.history.replaceState(null, '', `#${tab}`);
  };

  const handleJumpToReplay = (modelId: string, episodeId?: string) => {
    setReplayTargetModel(modelId);
    if (episodeId) {
      setReplayTargetEpisode(episodeId);
    }
    switchTab('replay');
  };

  return (
    <div>
      {/* Committed Prussian-Slate Top Command Bar */}
      <header className="command-shell">
        <div className="shell-inner">
          <div className="shell-top-row">
            <div className="brand-cluster">
              <svg
                className="brand-mark"
                viewBox="0 0 64 64"
                fill="none"
                aria-hidden="true"
              >
                <rect width="64" height="64" rx="12" fill="#182732" stroke="#334B5E" strokeWidth="2" />
                <line x1="10" y1="32" x2="54" y2="32" stroke="#637B8E" strokeWidth="1.5" strokeDasharray="3 3" />
                <line x1="20" y1="13" x2="20" y2="29" stroke="#18A974" strokeWidth="2.5" strokeLinecap="round" />
                <rect x="16" y="17" width="8" height="9" rx="1.5" fill="#18A974" />
                <line x1="32" y1="11" x2="32" y2="28" stroke="#18A974" strokeWidth="2.5" strokeLinecap="round" />
                <rect x="28" y="14" width="8" height="11" rx="1.5" fill="#18A974" />
                <line x1="44" y1="35" x2="44" y2="51" stroke="#E0523C" strokeWidth="2.5" strokeLinecap="round" />
                <rect x="40" y="37" width="8" height="10" rx="1.5" fill="#E0523C" />
                <circle cx="44" cy="20" r="4" fill="#4D89FF" />
              </svg>

              <div className="brand-title-wrap">
                <h1>
                  ScalpBench
                  <span className="version-stamp">v{data?.version || '1.0'}</span>
                </h1>
                <p className="brand-subtitle">
                  Sequential 1-Minute Intraday Scalping &amp; Calibration Benchmark for System One Decision Models
                </p>
              </div>
            </div>

            <div className="shell-actions">
              <button
                id="primary-replay-cta"
                type="button"
                className="btn-primary-action"
                onClick={() => switchTab('replay')}
              >
                <Play size={14} strokeWidth={2.2} />
                Inspect Trade Replay
              </button>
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
            <nav className="nav-tabs" role="tablist" aria-label="Benchmark workbench sections">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'leaderboard'}
                className="nav-tab"
                onClick={() => switchTab('leaderboard')}
              >
                <BarChart3 size={15} strokeWidth={1.9} />
                Leaderboard &amp; Calibration
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'replay'}
                className="nav-tab"
                onClick={() => switchTab('replay')}
              >
                <Activity size={15} strokeWidth={1.9} />
                1m Trade Replay
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'matrix'}
                className="nav-tab"
                onClick={() => switchTab('matrix')}
              >
                <Grid3X3 size={15} strokeWidth={1.9} />
                Regime &amp; Asset Matrix
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'methodology'}
                className="nav-tab"
                onClick={() => switchTab('methodology')}
              >
                <BookOpen size={15} strokeWidth={1.9} />
                Methodology &amp; CLI
              </button>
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
